import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { Auth } from './auth';
import { API_URL } from '../config/api';

// Categorías disponibles

export const CATEGORIAS = [
  'Alimentación',
  'Supermercado',
  'Transporte',
  'Servicios',
  'Salud y medicamentos',
  'Entretenimiento',
  'Mascotas',
  'Compras personales',
  'Otros'
] as const;

export type CategoriaGasto = typeof CATEGORIAS[number];

// Estructura de un gasto registrado

export interface Movimiento {
  id: number;
  descripcion: string;
  monto: number;
  categoria: CategoriaGasto;
  fecha: string;
  nota: string;
  fotografia: string | null;
}

// Datos necesarios para crear un gasto

export interface NuevoMovimiento {
  descripcion: string;
  monto: number;
  categoria: CategoriaGasto;
  fecha: string;
  nota: string;
  fotografia?: string | null;
}

export interface ResumenGastos {
  gastos: Movimiento[];
  total: number;
}

export interface ResultadoRegistro {
  mensaje: string;
  gasto: Movimiento;
}

@Injectable({
  providedIn: 'root'
})
export class Gastos {

  private readonly cliente = inject(HttpClient);
  private readonly autenticacion = inject(Auth);

  private readonly ruta = `${API_URL}/gastos`;

  // Recuperar los gastos del usuario autenticado

  async consultarMovimientos(): Promise<ResumenGastos> {

    const headers =
      await this.autenticacion.generarEncabezados();

    return firstValueFrom(
      this.cliente.get<ResumenGastos>(
        this.ruta,
        { headers }
      )
    );
  }

  // Registrar un movimiento nuevo

  async agregarMovimiento(
    datos: NuevoMovimiento
  ): Promise<ResultadoRegistro> {

    const headers =
      await this.autenticacion.generarEncabezados();

    return firstValueFrom(
      this.cliente.post<ResultadoRegistro>(
        this.ruta,
        datos,
        { headers }
      )
    );
  }

  // Eliminar un gasto existente

  async eliminarMovimiento(
    identificador: number
  ): Promise<{ mensaje: string }> {

    const headers =
      await this.autenticacion.generarEncabezados();

    return firstValueFrom(
      this.cliente.delete<{ mensaje: string }>(
        `${this.ruta}/${identificador}`,
        { headers }
      )
    );
  }

  // Recuperar la fotografía de un recibo

  async descargarRecibo(enlace: string): Promise<Blob> {

    const direccion = new URL(enlace);

    if (!/^\/uploads\/[a-f0-9]{32}\.jpg$/.test(
      direccion.pathname
    )) {
      throw new Error('La dirección del recibo no es válida.');
    }

    const headers =
      await this.autenticacion.generarEncabezados();

    return firstValueFrom(
      this.cliente.get(
        `${API_URL}${direccion.pathname}`,
        {
          headers,
          responseType: 'blob'
        }
      )
    );
  }
}
