import type { ServiceType } from "./service";
import { normalizeWaNumber } from "./whatsapp";

export type BuyerFields = {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
};

export type BuyerErrors = Partial<Record<keyof BuyerFields, string>>;

/** Periksa isian pembeli sebelum dikirim. Aturannya sama dengan createOrder di server, yang tetap memeriksa ulang. */
export function validateBuyer(v: BuyerFields, serviceType: ServiceType): BuyerErrors {
  const errors: BuyerErrors = {};
  const delivery = serviceType === "DELIVERY";
  if (!v.customerName.trim()) errors.customerName = "Tulis namamu, supaya pesanannya tidak tertukar.";
  if (delivery && !v.customerPhone.trim()) {
    errors.customerPhone = "Tulis nomor WhatsApp, supaya kurir bisa menghubungi.";
  } else {
    try {
      normalizeWaNumber(v.customerPhone);
    } catch (err) {
      errors.customerPhone = (err as Error).message;
    }
  }
  if (delivery && !v.deliveryAddress.trim()) errors.deliveryAddress = "Tulis alamat lengkap untuk diantar.";
  return errors;
}
