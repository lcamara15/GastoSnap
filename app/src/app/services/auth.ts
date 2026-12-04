import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Preferences } from '@capacitor/preferences';
import { firstValueFrom } from 'rxjs';

import { API_URL } from '../config/api';

export interface DatosUsuario {
  id: number;
  nombre: string;
  correo: string;
  codigo: string;
}

export interface RespuestaAuth {
  mensaje: string;
  token: string;
  usuario: DatosUsuario;
}

export interface DatosRegistro {
  nombre: string;
  correo: string;
  codigo: string;
  contrasena: string;
  confirmacion: string;
}

@Injectable({
  providedIn: 'root'
})
export class Auth {

  private readonly cliente = inject(HttpClient);
  private readonly storageKey = 'gastosnap_sesion';

  // Registro de nuevos usuarios
  async crearCuenta(datos: DatosRegistro): Promise<RespuestaAuth> {

    const resultado = await firstValueFrom(
      this.cliente.post<RespuestaAuth>(
        `${API_URL}/auth/registro`,
        datos
      )
    );

    await this.almacenarSesion(resultado);

    return resultado;
  }

  // Autenticación de usuarios
  async autenticar(
    correo: string,
    contrasena: string
  ): Promise<RespuestaAuth> {

    const credenciales = { correo, contrasena };

    const resultado = await firstValueFrom(
      this.cliente.post<RespuestaAuth>(
        `${API_URL}/auth/login`,
        credenciales
      )
    );

    await this.almacenarSesion(resultado);

    return resultado;
  }

  // Persistencia de la sesión
  private async almacenarSesion(
    datos: RespuestaAuth
  ): Promise<void> {

    await Preferences.set({
      key: this.storageKey,
      value: JSON.stringify(datos)
    });
  }

  // Comprobación de vigencia del token
  private tokenVigente(token: string): boolean {

    try {
      const segmentos = token.split('.');

      if (segmentos.length !== 3) {
        return false;
      }

      const contenido = segmentos[1]
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      const base64 = contenido.padEnd(
        Math.ceil(contenido.length / 4) * 4,
        '='
      );

      const informacion = JSON.parse(atob(base64));

      return (
        typeof informacion.exp === 'number' &&
        informacion.exp * 1000 > Date.now()
      );

    } catch {
      return false;
    }
  }

  // Recuperación de la sesión almacenada
  async recuperarSesion(): Promise<RespuestaAuth | null> {

    const almacenamiento = await Preferences.get({
      key: this.storageKey
    });

    if (!almacenamiento.value) {
      return null;
    }

    try {
      const sesion: RespuestaAuth = JSON.parse(
        almacenamiento.value
      );

      if (
        !sesion.usuario ||
        typeof sesion.usuario.codigo !== 'string' ||
        !/^[0-9]{4}$/.test(sesion.usuario.codigo) ||
        !sesion.token ||
        !this.tokenVigente(sesion.token)
      ) {
        await this.finalizarSesion();
        return null;
      }

      return sesion;

    } catch {
      await this.finalizarSesion();
      return null;
    }
  }

  // Datos del usuario autenticado
  async usuarioActual(): Promise<DatosUsuario | null> {

    const sesion = await this.recuperarSesion();

    return sesion?.usuario ?? null;
  }

  // Recuperación del JWT
  async recuperarToken(): Promise<string | null> {

    const sesion = await this.recuperarSesion();

    return sesion?.token ?? null;
  }

  // Comprobación de sesión activa
  async sesionActiva(): Promise<boolean> {

    const token = await this.recuperarToken();

    return token !== null;
  }

  // Encabezados para solicitudes protegidas
  async generarEncabezados(): Promise<HttpHeaders> {

    const token = await this.recuperarToken();

    if (!token) {
      throw new Error(
        'La sesión no está disponible. Inicia sesión nuevamente.'
      );
    }

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  // Cierre de sesión
  async finalizarSesion(): Promise<void> {

    await Preferences.remove({
      key: this.storageKey
    });
  }
}
