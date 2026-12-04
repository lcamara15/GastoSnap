import { Component, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import {
  IonContent,
  IonInput,
  IonButton,
  IonIcon
} from '@ionic/angular';

import { addIcons } from 'ionicons';

import {
  arrowBackOutline,
  arrowForwardOutline,
  personOutline,
  mailOutline,
  fingerPrintOutline,
  lockClosedOutline,
  shieldCheckmarkOutline,
  eyeOutline,
  eyeOffOutline
} from 'ionicons/icons';

import {
  Auth,
  DatosRegistro
} from '../../services/auth';

import { Notificaciones } from '../../services/notificaciones';

@Component({
  selector: 'app-registro',
  templateUrl: './registro.page.html',
  styleUrls: ['./registro.page.scss'],
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonContent,
    IonInput,
    IonButton,
    IonIcon
  ]
})
export class RegistroPage {

  private readonly autenticacion = inject(Auth);
  private readonly navegacion = inject(Router);
  private readonly avisos = inject(Notificaciones);

  nuevoUsuario: DatosRegistro = {
    nombre: '',
    correo: '',
    codigo: '',
    contrasena: '',
    confirmacion: ''
  };

  claveVisible = false;
  confirmacionVisible = false;
  enviando = false;

  constructor() {
    addIcons({
      arrowBackOutline,
      arrowForwardOutline,
      personOutline,
      mailOutline,
      fingerPrintOutline,
      lockClosedOutline,
      shieldCheckmarkOutline,
      eyeOutline,
      eyeOffOutline
    });
  }

  // Validación del código de usuario
  get codigoValido(): boolean {
    return /^[0-9]{4}$/.test(
      this.nuevoUsuario.codigo
    );
  }

  // Comprobación de contraseñas
  get clavesCoinciden(): boolean {
    return this.nuevoUsuario.contrasena ===
      this.nuevoUsuario.confirmacion;
  }

  alternarClave(): void {
    this.claveVisible = !this.claveVisible;
  }

  alternarConfirmacion(): void {
    this.confirmacionVisible = !this.confirmacionVisible;
  }

  async registrar(formulario: NgForm): Promise<void> {

    if (
      formulario.invalid ||
      !this.codigoValido ||
      !this.clavesCoinciden ||
      this.enviando
    ) {
      return;
    }

    this.enviando = true;

    let indicador:
      Awaited<ReturnType<Notificaciones['presentarCarga']>>
      | undefined;

    try {

      indicador = await this.avisos.presentarCarga(
        'Preparando tu cuenta...'
      );

      const resultado = await this.autenticacion.crearCuenta({
        ...this.nuevoUsuario,
        nombre: this.nuevoUsuario.nombre.trim(),
        correo: this.nuevoUsuario.correo.trim(),
        codigo: this.nuevoUsuario.codigo.trim()
      });

      formulario.resetForm({
        nombre: '',
        correo: '',
        codigo: '',
        contrasena: '',
        confirmacion: ''
      });

      await this.navegacion.navigateByUrl('/gastos', {
        replaceUrl: true
      });

      await this.avisos.notificar(
        `¡Cuenta creada! Bienvenido, ${resultado.usuario.nombre}.`
      );

    } catch (error) {

      await this.avisos.notificar(
        this.avisos.interpretarError(error),
        'danger'
      );

    } finally {

      if (indicador) {
        await indicador.dismiss();
      }

      this.enviando = false;
    }
  }
}
