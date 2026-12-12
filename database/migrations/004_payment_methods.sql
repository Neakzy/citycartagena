-- Formas de pago que acepta cada oferta (solo informativo: la plataforma no cobra ni procesa pagos).
-- Lista separada por comas de: cash (efectivo), transfer (transferencia) y card (datáfono). Vacío = a confirmar con el vendedor.
ALTER TABLE experiences ADD COLUMN payment_methods text NOT NULL DEFAULT '';

-- Ofertas de demostración ya existentes: variedad realista para que se vea cómo luce la información.
UPDATE experiences SET payment_methods = CASE id % 4
  WHEN 0 THEN 'cash'
  WHEN 1 THEN 'cash,transfer'
  WHEN 2 THEN 'cash,transfer,card'
  ELSE 'cash,card' END
WHERE is_demo = 1 AND payment_methods = '';
