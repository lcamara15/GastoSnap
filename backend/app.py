import os
import re
import base64
import binascii
import secrets
import sqlite3

from uuid import uuid4
from decimal import Decimal, InvalidOperation
from datetime import date, datetime, timedelta, timezone

from flask import Flask, request, jsonify, send_from_directory, url_for
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    jwt_required,
    get_jwt_identity
)

from werkzeug.security import generate_password_hash, check_password_hash

from database import conectar, inicializar_db, BASE_DIR


app = Flask(__name__)
CORS(app)

DIRECTORIO_RECIBOS = BASE_DIR / "uploads"
DIRECTORIO_RECIBOS.mkdir(exist_ok=True)

CATEGORIAS_GASTO = (
    "Alimentación",
    "Supermercado",
    "Transporte",
    "Servicios",
    "Salud y medicamentos",
    "Entretenimiento",
    "Mascotas",
    "Compras personales",
    "Otros"
)


# Configuración de seguridad

def generar_clave():
    clave_entorno = os.environ.get("JWT_SECRET_KEY")

    if clave_entorno:
        return clave_entorno

    ruta_clave = BASE_DIR / ".jwt_secret"

    if not ruta_clave.exists():
        ruta_clave.write_text(secrets.token_hex(32))

    return ruta_clave.read_text().strip()


app.config["JWT_SECRET_KEY"] = generar_clave()
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=8)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024

jwt = JWTManager(app)

inicializar_db()


# Funciones auxiliares

def respuesta_error(mensaje, estado=422):
    return jsonify({"mensaje": mensaje}), estado


def leer_peticion():
    contenido = request.get_json(silent=True)
    return contenido if isinstance(contenido, dict) else {}


def limpiar_campo(contenido, campo):
    valor = contenido.get(campo)

    if isinstance(valor, str):
        return valor.strip()

    return ""


def validar_correo(correo):
    patron = r"[^@\s]+@[^@\s]+\.[^@\s]+"
    return re.fullmatch(patron, correo) is not None


def validar_codigo(codigo):
    return re.fullmatch(r"[0-9]{4}", codigo) is not None


def obtener_fecha_local():
    zona_horaria = timezone(timedelta(hours=-6))
    return datetime.now(zona_horaria).date()


def preparar_usuario(usuario_id, nombre, correo, codigo, mensaje):
    token = create_access_token(identity=str(usuario_id))

    return {
        "mensaje": mensaje,
        "token": token,
        "usuario": {
            "id": usuario_id,
            "nombre": nombre,
            "correo": correo,
            "codigo": codigo
        }
    }


def convertir_gasto(registro):
    enlace_recibo = None

    if registro["fotografia"]:
        enlace_recibo = url_for(
            "consultar_recibo",
            nombre=registro["fotografia"],
            _external=True
        )

    return {
        "id": registro["id"],
        "descripcion": registro["descripcion"],
        "monto": registro["monto_centavos"] / 100,
        "categoria": registro["categoria"],
        "fecha": registro["fecha"],
        "nota": registro["nota"],
        "fotografia": enlace_recibo
    }


# Validación de gastos

def validar_gasto(contenido):
    descripcion = limpiar_campo(contenido, "descripcion")
    categoria = limpiar_campo(contenido, "categoria")
    fecha = limpiar_campo(contenido, "fecha")
    nota = limpiar_campo(contenido, "nota")
    fotografia = contenido.get("fotografia")

    if not 3 <= len(descripcion) <= 50:
        raise ValueError(
            "La descripción debe tener entre 3 y 50 caracteres."
        )

    try:
        monto = Decimal(str(contenido.get("monto")))
    except (InvalidOperation, ValueError, TypeError):
        raise ValueError("Ingresa un monto válido.")

    if not monto.is_finite() or monto <= 0:
        raise ValueError("El monto debe ser mayor que cero.")

    if monto.as_tuple().exponent < -2:
        raise ValueError("El monto admite hasta 2 decimales.")

    if monto > Decimal("999999999.99"):
        raise ValueError("El monto supera el límite permitido.")

    centavos = int(monto * 100)

    if categoria not in CATEGORIAS_GASTO:
        raise ValueError("Selecciona una categoría válida.")

    try:
        fecha_seleccionada = date.fromisoformat(fecha)
    except ValueError:
        raise ValueError("Ingresa una fecha válida.")

    if fecha_seleccionada.isoformat() != fecha:
        raise ValueError("El formato de fecha no es válido.")

    if fecha_seleccionada > obtener_fecha_local():
        raise ValueError("La fecha no puede ser futura.")

    if len(nota) > 150:
        raise ValueError("La nota admite hasta 150 caracteres.")

    if categoria == "Otros" and not nota:
        raise ValueError(
            "Debes escribir una nota al seleccionar Otros."
        )

    if centavos >= 10000 and not fotografia:
        raise ValueError(
            "La fotografía es obligatoria en gastos de Q100.00 o más."
        )

    return {
        "descripcion": descripcion,
        "centavos": centavos,
        "categoria": categoria,
        "fecha": fecha,
        "nota": nota,
        "fotografia": fotografia
    }


# Almacenamiento de fotografías

def guardar_recibo(fotografia):
    if not fotografia:
        return None

    if not isinstance(fotografia, str):
        raise ValueError("La fotografía no es válida.")

    if fotografia.startswith("data:image/jpeg;base64,"):
        fotografia = fotografia.split(",", 1)[1]

    try:
        imagen = base64.b64decode(
            fotografia,
            validate=True
        )

    except (ValueError, binascii.Error):
        raise ValueError("No se pudo procesar la fotografía.")

    if len(imagen) > 3 * 1024 * 1024:
        raise ValueError("La fotografía supera los 3 MB.")

    if not imagen.startswith(b"\xff\xd8\xff"):
        raise ValueError("La fotografía debe tener formato JPEG.")

    nombre_recibo = f"{uuid4().hex}.jpg"
    ruta_recibo = DIRECTORIO_RECIBOS / nombre_recibo

    ruta_recibo.write_bytes(imagen)

    return nombre_recibo


def borrar_recibo(nombre_recibo):
    if nombre_recibo:
        try:
            ruta = DIRECTORIO_RECIBOS / nombre_recibo
            ruta.unlink(missing_ok=True)

        except OSError:
            app.logger.warning(
                "No se pudo eliminar el archivo del recibo."
            )


# Manejo de errores de autenticación

@jwt.unauthorized_loader
def sesion_requerida(motivo):
    return respuesta_error(
        "Debes iniciar sesión.", 401
    )


@jwt.invalid_token_loader
def sesion_invalida(motivo):
    return respuesta_error(
        "La sesión no es válida.", 401
    )


@jwt.expired_token_loader
def sesion_expirada(encabezado, contenido):
    return respuesta_error(
        "Tu sesión ha expirado.", 401
    )


@app.errorhandler(413)
def limite_archivo(excepcion):
    return respuesta_error(
        "La fotografía es demasiado grande.", 413
    )


# Verificación de la API

@app.get("/")
def estado_api():
    return jsonify({
        "aplicacion": "GastoSnap",
        "estado": "API en funcionamiento"
    })


# Registro de usuarios

@app.post("/auth/registro")
def registrar_usuario():
    contenido = leer_peticion()

    nombre = limpiar_campo(contenido, "nombre")
    correo = limpiar_campo(contenido, "correo").lower()
    codigo = limpiar_campo(contenido, "codigo")
    contrasena = contenido.get("contrasena")
    confirmacion = contenido.get("confirmacion")

    if not nombre or len(nombre) > 100:
        return respuesta_error("Ingresa un nombre válido.")

    if not validar_correo(correo):
        return respuesta_error("Ingresa un correo válido.")

    if not validar_codigo(codigo):
        return respuesta_error(
            "El código debe contener exactamente cuatro dígitos."
        )

    if not isinstance(contrasena, str) or len(contrasena) < 6:
        return respuesta_error(
            "La contraseña debe tener al menos 6 caracteres."
        )

    if contrasena != confirmacion:
        return respuesta_error("Las contraseñas no coinciden.")

    contrasena_segura = generate_password_hash(contrasena)
    db = conectar()

    try:
        resultado = db.execute("""
            INSERT INTO usuarios (
                nombre,
                correo,
                codigo,
                contrasena_hash
            )
            VALUES (?, ?, ?, ?)
        """, (
            nombre,
            correo,
            codigo,
            contrasena_segura
        ))

        nuevo_id = resultado.lastrowid
        db.commit()

    except sqlite3.IntegrityError:
        return respuesta_error(
            "El correo ya está registrado.", 409
        )

    finally:
        db.close()

    respuesta = preparar_usuario(
        nuevo_id,
        nombre,
        correo,
        codigo,
        "Cuenta creada correctamente."
    )

    return jsonify(respuesta), 201


# Inicio de sesión

@app.post("/auth/login")
def autenticar_usuario():
    contenido = leer_peticion()

    correo = limpiar_campo(contenido, "correo").lower()
    contrasena = contenido.get("contrasena")

    if not validar_correo(correo):
        return respuesta_error("Ingresa un correo válido.")

    if not isinstance(contrasena, str) or not contrasena:
        return respuesta_error("Ingresa tu contraseña.")

    db = conectar()

    usuario = db.execute("""
        SELECT
            id,
            nombre,
            correo,
            codigo,
            contrasena_hash
        FROM usuarios
        WHERE correo = ?
    """, (correo,)).fetchone()

    db.close()

    if usuario is None:
        return respuesta_error(
            "Correo o contraseña incorrectos.", 401
        )

    if not check_password_hash(
        usuario["contrasena_hash"], contrasena
    ):
        return respuesta_error(
            "Correo o contraseña incorrectos.", 401
        )

    respuesta = preparar_usuario(
        usuario["id"],
        usuario["nombre"],
        usuario["correo"],
        usuario["codigo"],
        "Sesión iniciada correctamente."
    )

    return jsonify(respuesta), 200


# Creación de gastos

@app.post("/gastos")
@jwt_required()
def registrar_gasto():
    propietario = int(get_jwt_identity())
    contenido = leer_peticion()

    try:
        datos = validar_gasto(contenido)
        recibo = guardar_recibo(datos["fotografia"])

    except ValueError as error:
        return respuesta_error(str(error))

    except OSError:
        return respuesta_error(
            "No se pudo almacenar la fotografía.", 500
        )

    db = conectar()

    try:
        resultado = db.execute("""
            INSERT INTO gastos (
                usuario_id,
                descripcion,
                monto_centavos,
                categoria,
                fecha,
                nota,
                fotografia
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            propietario,
            datos["descripcion"],
            datos["centavos"],
            datos["categoria"],
            datos["fecha"],
            datos["nota"],
            recibo
        ))

        registro = db.execute("""
            SELECT * FROM gastos
            WHERE id = ?
        """, (resultado.lastrowid,)).fetchone()

        db.commit()

    except sqlite3.Error:
        db.rollback()
        borrar_recibo(recibo)

        return respuesta_error(
            "No se pudo registrar el gasto.", 500
        )

    finally:
        db.close()

    return jsonify({
        "mensaje": "Gasto registrado correctamente.",
        "gasto": convertir_gasto(registro)
    }), 201


# Consulta de gastos

@app.get("/gastos")
@jwt_required()
def consultar_gastos():
    propietario = int(get_jwt_identity())
    db = conectar()

    movimientos = db.execute("""
        SELECT * FROM gastos
        WHERE usuario_id = ?
        ORDER BY fecha DESC, id DESC
    """, (propietario,)).fetchall()

    db.close()

    listado = [
        convertir_gasto(movimiento)
        for movimiento in movimientos
    ]

    acumulado = sum(
        movimiento["monto_centavos"]
        for movimiento in movimientos
    )

    return jsonify({
        "gastos": listado,
        "total": acumulado / 100
    }), 200


# Eliminación de gastos

@app.delete("/gastos/<int:gasto_id>")
@jwt_required()
def quitar_gasto(gasto_id):
    propietario = int(get_jwt_identity())
    db = conectar()

    try:
        movimiento = db.execute("""
            SELECT fotografia
            FROM gastos
            WHERE id = ? AND usuario_id = ?
        """, (gasto_id, propietario)).fetchone()

        if movimiento is None:
            return respuesta_error(
                "No se encontró el gasto.", 404
            )

        db.execute("""
            DELETE FROM gastos
            WHERE id = ? AND usuario_id = ?
        """, (gasto_id, propietario))

        db.commit()

    except sqlite3.Error:
        db.rollback()

        return respuesta_error(
            "No se pudo eliminar el gasto.", 500
        )

    finally:
        db.close()

    borrar_recibo(movimiento["fotografia"])

    return jsonify({
        "mensaje": "Gasto eliminado correctamente."
    }), 200


# Consulta de fotografías

@app.get("/uploads/<nombre>")
@jwt_required()
def consultar_recibo(nombre):
    propietario = int(get_jwt_identity())
    db = conectar()

    registro = db.execute("""
        SELECT id
        FROM gastos
        WHERE fotografia = ? AND usuario_id = ?
    """, (nombre, propietario)).fetchone()

    db.close()

    if registro is None:
        return respuesta_error(
            "Fotografía no encontrada.", 404
        )

    respuesta = send_from_directory(
        DIRECTORIO_RECIBOS,
        nombre,
        mimetype="image/jpeg"
    )

    respuesta.headers["Cache-Control"] = "private, no-store"

    return respuesta


# Ejecución del servidor

if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=False
    )
