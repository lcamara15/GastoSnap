import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

import {
  LoadingController,
  ToastController
} from '@ionic/angular';

@Injectable({
  providedIn: 'root'
})
export class Notificaciones {

  private readonly controladorCarga = inject(LoadingController);
  private readonly controladorToast = inject(ToastController);

  // Indicador de procesamiento
  async presentarCarga(texto = 'Procesando solicitud...') {

    const indicador = await this.controladorCarga.create({
      message: texto,
      spinner: 'crescent',
      backdropDismiss: false,
      cssClass: 'neon-loading'
    });

    await indicador.present();

    return indicador;
  }

  // Notificaciones de éxito, error o advertencia
  async notificar(
    texto: string,
    tipo: 'success' | 'danger' | 'warning' = 'success'
  ): Promise<void> {

    const mensaje = await this.controladorToast.create({
      message: texto,
      duration: 3000,
      position: 'bottom',
      color: tipo,
      cssClass: 'neon-toast',
      buttons: [
        {
          text: 'Cerrar',
          role: 'cancel'
        }
      ]
    });

    await mensaje.present();
  }

  // Interpretación de errores del servidor
  interpretarError(error: unknown): string {

    if (error instanceof HttpErrorResponse) {

      if (error.status === 0) {
        return 'No fue posible conectar con el servidor.';
      }

      if (typeof error.error?.mensaje === 'string') {
        return error.error.mensaje;
      }

      if (error.status === 401) {
        return 'La sesión no es válida o ha expirado.';
      }

      if (error.status >= 500) {
        return 'El servidor presentó un inconveniente.';
      }
    }

    if (error instanceof Error) {
      return error.message;
    }

    return 'Ocurrió un inconveniente. Inténtalo nuevamente.';
  }
}