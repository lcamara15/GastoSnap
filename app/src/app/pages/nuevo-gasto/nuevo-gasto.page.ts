import {
  Component,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  ReactiveFormsModule,
  FormBuilder,
  Validators,
  AbstractControl,
  ValidationErrors
} from '@angular/forms';

import { Router, RouterLink } from '@angular/router';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonInput,
  IonTextarea,
  IonSelect,
  IonSelectOption,
  IonButton,
  IonIcon,
  IonDatetime,
  IonDatetimeButton,
  IonModal
} from '@ionic/angular';

import {
  Camera,
  CameraResultType,
  CameraSource
} from '@capacitor/camera';

import { addIcons } from 'ionicons';

import {
  arrowBackOutline,
  documentTextOutline,
  gridOutline,
  calendarOutline,
  createOutline,
  cameraOutline,
  imageOutline,
  trashOutline,
  checkmarkCircleOutline,
  informationCircleOutline,
  walletOutline
} from 'ionicons/icons';

import {
  Gastos,
  CATEGORIAS,
  CategoriaGasto,
  NuevoMovimiento
} from '../../services/gastos';

import { Notificaciones } from '../../services/notificaciones';


@Component({
  selector: 'app-nuevo-gasto',
  templateUrl: './nuevo-gasto.page.html',
  styleUrls: ['./nuevo-gasto.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    IonContent,
    IonHeader,
    IonToolbar,
    IonInput,
    IonTextarea,
    IonSelect,
    IonSelectOption,
    IonButton,
    IonIcon,
    IonDatetime,
    IonDatetimeButton,
    IonModal
  ]
})
export class NuevoGastoPage {

  private readonly constructorFormulario = inject(FormBuilder);
  private readonly servicioGastos = inject(Gastos);
  private readonly avisos = inject(Notificaciones);
  private readonly navegacion = inject(Router);
  private readonly detector = inject(ChangeDetectorRef);

  readonly categorias = CATEGORIAS;

  fechaMaxima = this.obtenerFechaActual();

  guardando = false;
  capturando = false;
  intentoEnvio = false;

  vistaPrevia: string | null = null;


  // Estructura del formulario reactivo

  readonly formulario = this.constructorFormulario.nonNullable.group({

    descripcion: [
      '',
      [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(50),
        this.validarTexto
      ]
    ],

    monto: this.constructorFormulario.control<number | null>(
      null,
      [
        Validators.required,
        this.validarMonto
      ]
    ),

    categoria: [
      '',
      [
        Validators.required,
        this.validarCategoria
      ]
    ],

    fecha: [
      this.fechaMaxima,
      [
        Validators.required,
        this.validarFecha.bind(this)
      ]
    ],

    nota: [
      '',
      Validators.maxLength(150)
    ],

    fotografia: ['']

  });


  constructor() {

    addIcons({
      arrowBackOutline,
      documentTextOutline,
      gridOutline,
      calendarOutline,
      createOutline,
      cameraOutline,
      imageOutline,
      trashOutline,
      checkmarkCircleOutline,
      informationCircleOutline,
      walletOutline
    });

    // Validaciones dinámicas

    this.formulario.controls.monto.valueChanges.subscribe(
      () => this.actualizarValidaciones()
    );

    this.formulario.controls.categoria.valueChanges.subscribe(
      () => this.actualizarValidaciones()
    );

    this.actualizarValidaciones();
  }


  // Obtener fecha actual

  private obtenerFechaActual(): string {

    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Guatemala',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());

    const anio = partes.find(
      parte => parte.type === 'year'
    )?.value;

    const mes = partes.find(
      parte => parte.type === 'month'
    )?.value;

    const dia = partes.find(
      parte => parte.type === 'day'
    )?.value;

    return `${anio}-${mes}-${dia}`;
  }


  // Normalizar la fecha proporcionada por ion-datetime

  private normalizarFecha(valor: unknown): string {

    if (typeof valor !== 'string') {
      return '';
    }

    const contenido = valor.trim();

    if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}.*)?$/.test(contenido)) {
      return '';
    }

    return contenido.slice(0, 10);
  }


  // Evitar textos compuestos únicamente por espacios

  private validarTexto(
    control: AbstractControl
  ): ValidationErrors | null {

    const texto = String(control.value ?? '').trim();

    return texto.length >= 3
      ? null
      : { textoInvalido: true };
  }


  // Validar monto y cantidad de decimales

  private validarMonto(
    control: AbstractControl
  ): ValidationErrors | null {

    const valor = control.value;

    if (
      valor === null ||
      valor === undefined ||
      valor === ''
    ) {
      return null;
    }

    const cantidad = Number(valor);

    if (!Number.isFinite(cantidad)) {
      return { formatoMonto: true };
    }

    if (cantidad <= 0) {
      return { montoInvalido: true };
    }

    if (cantidad > 999999999.99) {
      return { montoExcedido: true };
    }

    const centavos = cantidad * 100;

    if (
      Math.abs(
        centavos - Math.round(centavos)
      ) > 0.0001
    ) {
      return { formatoMonto: true };
    }

    return null;
  }


  // Validar categoría seleccionada

  private validarCategoria(
    control: AbstractControl
  ): ValidationErrors | null {

    if (!control.value) {
      return null;
    }

    return CATEGORIAS.includes(
      control.value as CategoriaGasto
    )
      ? null
      : { categoriaInvalida: true };
  }


  // Impedir fechas posteriores al día actual

  private validarFecha(
    control: AbstractControl
  ): ValidationErrors | null {

    if (!control.value) {
      return null;
    }

    const fecha = this.normalizarFecha(
      control.value
    );

    if (!fecha) {
      return { fechaInvalida: true };
    }

    const fechaConvertida = new Date(
      `${fecha}T00:00:00Z`
    );

    if (
      Number.isNaN(fechaConvertida.getTime()) ||
      fechaConvertida.toISOString().slice(0, 10) !== fecha
    ) {
      return { fechaInvalida: true };
    }

    return fecha > this.obtenerFechaActual()
      ? { fechaFutura: true }
      : null;
  }


  // Validar notas obligatorias

  private validarNota(
    control: AbstractControl
  ): ValidationErrors | null {

    const contenido = String(control.value ?? '').trim();

    return contenido.length > 0
      ? null
      : { required: true };
  }


  // Actualizar requisitos de fotografía y nota

  private actualizarValidaciones(): void {

    const nota = this.formulario.controls.nota;
    const fotografia = this.formulario.controls.fotografia;

    if (this.notaObligatoria) {

      nota.setValidators([
        Validators.required,
        Validators.maxLength(150),
        this.validarNota
      ]);

    } else {

      nota.setValidators([
        Validators.maxLength(150)
      ]);
    }

    if (this.fotoObligatoria) {

      fotografia.setValidators([
        Validators.required
      ]);

    } else {

      fotografia.clearValidators();
    }

    nota.updateValueAndValidity({
      emitEvent: false
    });

    fotografia.updateValueAndValidity({
      emitEvent: false
    });

    this.detector.markForCheck();
  }


  // Propiedades auxiliares

  get campos() {

    return this.formulario.controls;
  }


  get fotoObligatoria(): boolean {

    return Number(
      this.campos.monto.value
    ) >= 100;
  }


  get notaObligatoria(): boolean {

    return this.campos.categoria.value === 'Otros';
  }


  get cantidadCaracteresNota(): number {

    return this.campos.nota.value.length;
  }


  // Preparar formulario al ingresar a la pantalla

  ionViewWillEnter(): void {

    this.reiniciarFormulario();
  }


  // Mostrar errores después de interactuar con un campo

  mostrarError(
    campo: keyof typeof this.formulario.controls
  ): boolean {

    const control = this.formulario.controls[campo];

    return control.invalid &&
      (control.touched || this.intentoEnvio);
  }


  // Actualizar el estado del campo de fecha

  actualizarFecha(): void {

    this.campos.fecha.markAsTouched();

    this.campos.fecha.updateValueAndValidity({
      emitEvent: false
    });

    this.detector.markForCheck();
  }


  // Capturar una fotografía utilizando Capacitor

  async capturarFotografia(): Promise<void> {

    if (this.capturando || this.guardando) {
      return;
    }

    this.capturando = true;
    this.detector.markForCheck();

    try {

      const resultado = await Camera.getPhoto({
        quality: 75,
        width: 1400,
        height: 1400,
        allowEditing: false,
        correctOrientation: true,
        saveToGallery: false,
        resultType: CameraResultType.Base64,
        source: CameraSource.Camera,
        webUseInput: true
      });

      if (!resultado.base64String) {

        throw new Error(
          'No se pudo obtener la fotografía.'
        );
      }

      if (
        resultado.format.toLowerCase() !== 'jpeg' &&
        resultado.format.toLowerCase() !== 'jpg'
      ) {

        throw new Error(
          'La fotografía debe tener formato JPEG.'
        );
      }

      const imagen = resultado.base64String;

      const relleno = imagen.endsWith('==')
        ? 2
        : imagen.endsWith('=')
          ? 1
          : 0;

      const cantidadBytes =
        Math.floor(imagen.length * 3 / 4) - relleno;

      if (cantidadBytes > 3 * 1024 * 1024) {

        throw new Error(
          'La fotografía no puede superar los 3 MB.'
        );
      }

      this.campos.fotografia.setValue(imagen);
      this.campos.fotografia.markAsTouched();

      this.vistaPrevia =
        `data:image/jpeg;base64,${imagen}`;

      this.detector.markForCheck();

      await this.avisos.notificar(
        'Comprobante incorporado correctamente.'
      );

    } catch (error) {

      const mensaje = error instanceof Error
        ? error.message
        : '';

      if (/permission|denied|not allowed|permiso/i.test(mensaje)) {

  await this.avisos.notificar(
    'Acceso a la cámara denegado. Revisa los permisos en los ajustes de tu dispositivo.',
    'warning'
  );

} else if (!/cancel|dismiss/i.test(mensaje)) {

  await this.avisos.notificar(
    mensaje || 'No se pudo acceder a la cámara.',
    'warning'
  );
}

    } finally {

      this.capturando = false;
      this.detector.markForCheck();
    }
  }


  // Retirar fotografía antes de guardar el gasto

  quitarFotografia(): void {

    this.vistaPrevia = null;

    this.campos.fotografia.setValue('');
    this.campos.fotografia.markAsTouched();

    this.detector.markForCheck();
  }


  // Restablecer los valores iniciales

  private reiniciarFormulario(): void {

    this.fechaMaxima = this.obtenerFechaActual();

    this.formulario.reset({
      descripcion: '',
      monto: null,
      categoria: '',
      fecha: this.fechaMaxima,
      nota: '',
      fotografia: ''
    });

    this.vistaPrevia = null;
    this.intentoEnvio = false;

    this.actualizarValidaciones();
    this.detector.markForCheck();
  }


  // Registrar el movimiento en el backend

  async guardarMovimiento(): Promise<void> {

    if (this.guardando || this.capturando) {
      return;
    }

    this.intentoEnvio = true;

    this.formulario.markAllAsTouched();

    this.actualizarValidaciones();

    this.campos.fecha.updateValueAndValidity({
      emitEvent: false
    });

    if (this.formulario.invalid) {

      this.detector.markForCheck();

      await this.avisos.notificar(
        'Revisa los campos del formulario.',
        'warning'
      );

      return;
    }

    this.guardando = true;
    this.detector.markForCheck();

    let indicador:
      Awaited<ReturnType<Notificaciones['presentarCarga']>>
      | undefined;

    try {

      indicador = await this.avisos.presentarCarga(
        'Guardando movimiento...'
      );

      const valores = this.formulario.getRawValue();

      const movimiento: NuevoMovimiento = {

        descripcion: valores.descripcion.trim(),

        monto: Number(
          Number(valores.monto).toFixed(2)
        ),

        categoria: valores.categoria as CategoriaGasto,

        fecha: this.normalizarFecha(valores.fecha),

        nota: valores.nota.trim(),

        fotografia: valores.fotografia || null
      };

      const respuesta =
        await this.servicioGastos.agregarMovimiento(
          movimiento
        );

      this.reiniciarFormulario();

      await indicador.dismiss();
      indicador = undefined;

      await this.navegacion.navigateByUrl('/gastos', {
        replaceUrl: true
      });

      await this.avisos.notificar(
        respuesta.mensaje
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

      this.guardando = false;
      this.detector.markForCheck();
    }
  }
}
