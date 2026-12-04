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
  receiptOutline,
  mailOutline,
  lockClosedOutline,
  arrowForwardOutline,
  eyeOutline,
  eyeOffOutline
} from 'ionicons/icons';

import { Auth } from '../../services/auth';
import { Notificaciones } from '../../services/notificaciones';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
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
export class LoginPage {

  private readonly autenticacion = inject(Auth);
  private readonly navegacion = inject(Router);
  private readonly avisos = inject(Notificaciones);

  correo = '';
  contrasena = '';

  claveVisible = false;
  enviando = false;

  constructor() {
    addIcons({
      receiptOutline,
      mailOutline,
      lockClosedOutline,
      arrowForwardOutline,
      eyeOutline,
      eyeOffOutline
    });
  }

  async ionViewWillEnter() {

    const sesion = await this.autenticacion.sesionActiva();

    if (sesion) {
      await this.navegacion.navigateByUrl('/gastos', {
        replaceUrl: true
      });
    }
  }

  alternarVisibilidad(): void {
    this.claveVisible = !this.claveVisible;
  }

  async acceder(formulario: NgForm): Promise<void> {

    if (formulario.invalid || this.enviando) {
      return;
    }

    this.enviando = true;

    let indicador:
      Awaited<ReturnType<Notificaciones['presentarCarga']>>
      | undefined;

    try {
      indicador = await this.avisos.presentarCarga(
        'Verificando credenciales...'
      );

      const sesion = await this.autenticacion.autenticar(
        this.correo.trim(),
        this.contrasena
      );

      formulario.resetForm({
        correo: '',
        contrasena: ''
      });

      await this.navegacion.navigateByUrl('/gastos', {
        replaceUrl: true
      });

      await this.avisos.notificar(
        `¡Bienvenido, ${sesion.usuario.nombre}!`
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
