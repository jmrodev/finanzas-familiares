import {
  Car,
  GraduationCap,
  HandCoins,
  House,
  Lightbulb,
  Pill,
  Receipt,
  ShoppingCart,
} from "lucide-react";
import { DESCUENTO } from "../utils/descuentos";

// Valor guardado (el mismo de siempre) y texto corto.
export const CATEGORIAS = [
  ["Supermercado / Comida", "Comida"],
  ["Servicios / Facturas A4", "Servicios"],
  ["Transporte / Nafta", "Transporte"],
  ["Salud / Farmacia", "Salud"],
  ["Educación / Cuotas", "Educación"],
  ["Varios / Hogar", "Hogar y varios"],
];

export const MEDIOS = [
  ["Transferencia", "Transferencia / Mercado Pago"],
  ["Tarjeta Débito", "Tarjeta de débito"],
  ["Tarjeta Crédito", "Tarjeta de crédito"],
  ["Efectivo", "Efectivo"],
  [DESCUENTO, "Descuento de sueldo"],
];

const ICONOS = [
  ["Supermercado", ShoppingCart],
  ["Servicios", Lightbulb],
  ["Salud", Pill],
  ["Educación", GraduationCap],
  ["Transporte", Car],
  ["Hogar", House],
  ["Préstamo", HandCoins],
];

export const iconoDeCategoria = (categoria) =>
  ICONOS.find(([texto]) => categoria.includes(texto))?.[1] || Receipt;

export const nombreDeCategoria = (categoria) =>
  CATEGORIAS.find(([valor]) => valor === categoria)?.[1] || categoria;
