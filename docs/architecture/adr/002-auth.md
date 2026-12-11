# ADR-002: Autenticación propia con sesiones

**Estado:** aceptado · **Fecha:** 2026-12-11

**Decisión.** Cuenta única con varios roles (`user_roles`) y modo activo turista/prestador guardado en la sesión. Contraseñas con scrypt; sesión con token aleatorio en cookie HttpOnly (en la base solo se guarda su hash); token CSRF por sesión; expiración configurable.

**Consecuencias.** No se depende de un proveedor externo. No hay recuperación de contraseña ni verificación de correo: queda como siguiente paso (o como motivo para migrar a Supabase Auth).
