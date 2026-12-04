import {
  Component,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import {
  IonContent,
  IonHeader,
  IonFooter,
  IonToolbar,
  IonButton,
  IonIcon,
  IonCard,
  IonList,
  IonItem,
  IonChip,
  IonSelect,
  IonSelectOption,
  IonFab,
  IonFabButton,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonModal,
  AlertController
} from '@ionic/angular';

import { addIcons } from 'ionicons';

import {
  receiptOutline,
  walletOutline,
  logOutOutline,
  addOutline,
  filterOutline,
  restaurantOutline,
  cartOutline,
  carOutline,
  flashOutline,
  medkitOutline,
  gameControllerOutline,
  pawOutline,
  bagHandleOutline,
  gridOutline,
  trashOutline,
  calendarOutline,
  imageOutline,
  closeOutline,
  documentTextOutline,
  arrowForwardOutline,
  refreshOutline
} from 'ionicons/icons';

import {
  Auth,
  DatosUsuario
} from '../../services/auth';

import {
  Gastos,
  Movimiento,
  CategoriaGasto,
  CATEGORIAS
} from '../../services/gastos';

import { Notificaciones } from '../../services/notificaciones';


@Component({
  selector: 'app-gastos',
  templateUrl: './gastos.page.html',
  styleUrls: ['./gastos.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    IonContent,
    IonHeader,
    IonFooter,
    IonToolbar,
    IonButton,
    IonIcon,
    IonCard,
    IonList,
    IonItem,
    IonChip,
    IonSelect,
    IonSelectOption,
    IonFab,
    IonFabButton,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    IonModal
  ]
})
export class GastosPage {

  private readonly autenticacion = inject(Auth);
  private readonly servicioGastos = inject(Gastos);
  private readonly avisos = inject(Notificaciones);
  private readonly navegacion = inject(Router);
  private readonly alertas = inject(AlertController);
  private readonly detector = inject(ChangeDetectorRef);

  usuario: DatosUsuario | null = null;

  movimientos: Movimiento[] = [];
  totalAcumulado = 0;

  readonly categorias = CATEGORIAS;

  categoriaSeleccionada: CategoriaGasto | 'Todas' = 'Todas';

  cargando = true;
  errorCarga = false;

  recibos: Record<number, string> = {};
  reciboSeleccionado: string | null = null;
  descripcionRecibo = '';

  visorAbierto = false;

  private versionCarga = 0;


  // Configuración visual de categorías

  readonly estilosCategoria: Record<
    CategoriaGasto,
    { icono: string; clase: string }
  > = {

    'Alimentación': {
      icono: 'restaurant-outline',
      clase: 'categoria-alimentacion'
    },

    'Supermercado': {
      icono: 'cart-outline',
      clase: 'categoria-supermercado'
    },

    'Transporte': {
      icono: 'car-outline',
      clase: 'categoria-transporte'
    },

    'Servicios': {
      icono: 'flash-outline',
      clase: 'categoria-servicios'
    },

    'Salud y medicamentos': {
      icono: 'medkit-outline',
      clase: 'categoria-salud'
    },

    'Entretenimiento': {
      icono: 'game-controller-outline',
      clase: 'categoria-entretenimiento'
    },

    'Mascotas': {
      icono: 'paw-outline',
      clase: 'categoria-mascotas'
    },

    'Compras personales': {
      icono: 'bag-handle-outline',
      clase: 'categoria-compras'
    },

    'Otros': {
      icono: 'grid-outline',
      clase: 'categoria-otros'
    }
  };


  constructor() {

    addIcons({
      receiptOutline,
      walletOutline,
      logOutOutline,
      addOutline,
      filterOutline,
      restaurantOutline,
      cartOutline,
      carOutline,
      flashOutline,
      medkitOutline,
      gameControllerOutline,
      pawOutline,
      bagHandleOutline,
      gridOutline,
      trashOutline,
      calendarOutline,
      imageOutline,
      closeOutline,
      documentTextOutline,
      arrowForwardOutline,
      refreshOutline
    });
  }


  // Actualizar información al ingresar a la pantalla

  async ionViewWillEnter(): Promise<void> {

    this.usuario = await this.autenticacion.usuarioActual();

    if (!this.usuario) {

      await this.navegacion.navigateByUrl('/login', {
        replaceUrl: true
      });

      return;
    }

    this.detector.markForCheck();

    await this.cargarMovimientos();
  }


  // Liberar las fotografías temporales al salir

  ionViewWillLeave(): void {

    this.versionCarga++;

    this.cerrarRecibo();
    this.liberarRecibos();
  }


  // Obtener el primer nombre del usuario

  get primerNombre(): string {

    return this.usuario?.nombre
      .trim()
      .split(/\s+/)[0] || 'Usuario';
  }


  // Cantidad de movimientos registrados

  get cantidadMovimientos(): number {

    return this.movimientos.length;
  }


  
// Filtrar gastos según la categoría seleccionada

get movimientosFiltrados(): Movimiento[] {

  if (this.categoriaSeleccionada === 'Todas') {
    return this.movimientos;
  }

  return this.movimientos.filter(
    movimiento =>
      movimiento.categoria === this.categoriaSeleccionada
  );
}


// Calcular el total según los movimientos filtrados

get totalFiltrado(): number {

  return this.movimientosFiltrados.reduce(
    (acumulado, movimiento) =>
      acumulado + Math.round(movimiento.monto * 100),
    0
  ) / 100;
}

  // Convertir los montos a formato monetario

  formatoMoneda(monto: number): string {

    return new Intl.NumberFormat('es-GT', {
      style: 'currency',
      currency: 'GTQ',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(monto);
  }


  // Presentar las fechas en un formato legible

  formatoFecha(fecha: string): string {

    const valor = new Date(`${fecha}T12:00:00`);

    return new Intl.DateTimeFormat('es-GT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(valor);
  }


  // Recuperar los movimientos desde Flask

  async cargarMovimientos(
    mostrarCarga = true
  ): Promise<void> {

    const version = ++this.versionCarga;

    this.cargando = mostrarCarga;
    this.errorCarga = false;

    this.detector.markForCheck();

    try {

      const resultado =
        await this.servicioGastos.consultarMovimientos();

      if (version !== this.versionCarga) {
        return;
      }

      this.liberarRecibos();

      this.movimientos = resultado.gastos;
      this.totalAcumulado = resultado.total;

      this.cargando = false;

      this.detector.markForCheck();

      await this.cargarRecibos(version);

    } catch (error) {

      if (version !== this.versionCarga) {
        return;
      }

      if (
        error instanceof HttpErrorResponse &&
        error.status === 401
      ) {

        await this.autenticacion.finalizarSesion();

        await this.navegacion.navigateByUrl('/login', {
          replaceUrl: true
        });

        await this.avisos.notificar(
          'Tu sesión ha expirado.',
          'warning'
        );

        return;
      }

      this.errorCarga = true;

      this.detector.markForCheck();

      await this.avisos.notificar(
        this.avisos.interpretarError(error),
        'danger'
      );

    } finally {

      if (version === this.versionCarga) {

        this.cargando = false;

        this.detector.markForCheck();
      }
    }
  }


  // Descargar fotografías protegidas por JWT

  private async cargarRecibos(
    version: number
  ): Promise<void> {

    const movimientosConFoto = this.movimientos.filter(
      movimiento => movimiento.fotografia
    );

    await Promise.all(

      movimientosConFoto.map(async movimiento => {

        try {

          const imagen =
            await this.servicioGastos.descargarRecibo(
              movimiento.fotografia!
            );

          if (version !== this.versionCarga) {
            return;
          }

          this.recibos[movimiento.id] =
            URL.createObjectURL(imagen);

          this.detector.markForCheck();

        } catch {

          console.warn(
            `No se pudo cargar el recibo ${movimiento.id}.`
          );

        }
      })
    );
  }


  // Liberar las direcciones temporales de las imágenes

  private liberarRecibos(): void {

    Object.values(this.recibos).forEach(
      direccion => URL.revokeObjectURL(direccion)
    );

    this.recibos = {};
  }


  // Actualización manual mediante desplazamiento

  async actualizarLista(evento: Event): Promise<void> {

    const refresher =
      evento.target as HTMLIonRefresherElement;

    try {

      await this.cargarMovimientos(false);

    } finally {

      await refresher.complete();
    }
  }


  // Abrir una fotografía en tamaño ampliado

  mostrarRecibo(movimiento: Movimiento): void {

    const fotografia = this.recibos[movimiento.id];

    if (!fotografia) {

      void this.avisos.notificar(
        'La fotografía todavía no está disponible.',
        'warning'
      );

      return;
    }

    this.reciboSeleccionado = fotografia;
    this.descripcionRecibo = movimiento.descripcion;
    this.visorAbierto = true;
  }


  cerrarRecibo(): void {

    this.visorAbierto = false;
    this.reciboSeleccionado = null;
    this.descripcionRecibo = '';
  }


  // Solicitar confirmación antes de eliminar un gasto

  async confirmarEliminacion(
    movimiento: Movimiento
  ): Promise<void> {

    const alerta = await this.alertas.create({

      header: 'Eliminar movimiento',

      message:
        `¿Deseas eliminar "${movimiento.descripcion}"? ` +
        'Esta acción no se puede deshacer.',

      cssClass: 'neon-alert',

      buttons: [
        {
          text: 'Cancelar',
          role: 'cancel'
        },
        {
          text: 'Eliminar',
          role: 'destructive'
        }
      ]
    });

    await alerta.present();

    const respuesta = await alerta.onDidDismiss();

    if (respuesta.role === 'destructive') {

      await this.eliminarGasto(movimiento.id);
    }
  }


  // Eliminar el movimiento seleccionado

  private async eliminarGasto(
    identificador: number
  ): Promise<void> {

    let indicador:
      Awaited<ReturnType<Notificaciones['presentarCarga']>>
      | undefined;

    try {

      indicador = await this.avisos.presentarCarga(
        'Eliminando movimiento...'
      );

      const resultado =
        await this.servicioGastos.eliminarMovimiento(
          identificador
        );

      await this.cargarMovimientos(false);

      await this.avisos.notificar(resultado.mensaje);

    } catch (error) {

      await this.avisos.notificar(
        this.avisos.interpretarError(error),
        'danger'
      );

    } finally {

      if (indicador) {
        await indicador.dismiss();
      }
    }
  }


  // Solicitar confirmación para cerrar sesión

  async confirmarSalida(): Promise<void> {

    const alerta = await this.alertas.create({

      header: 'Cerrar sesión',

      message: '¿Deseas salir de tu cuenta de GastoSnap?',

      cssClass: 'neon-alert',

      buttons: [
        {
          text: 'Cancelar',
          role: 'cancel'
        },
        {
          text: 'Salir',
          role: 'confirm'
        }
      ]
    });

    await alerta.present();

    const respuesta = await alerta.onDidDismiss();

    if (respuesta.role !== 'confirm') {
      return;
    }

    this.versionCarga++;

    this.cerrarRecibo();
    this.liberarRecibos();

    await this.autenticacion.finalizarSesion();

    this.usuario = null;
    this.movimientos = [];
    this.totalAcumulado = 0;
    this.categoriaSeleccionada = 'Todas';

    await this.navegacion.navigateByUrl('/login', {
      replaceUrl: true
    });

    await this.avisos.notificar(
      'Sesión cerrada correctamente.'
    );
  }
}
