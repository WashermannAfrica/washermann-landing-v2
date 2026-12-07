// Central site constants. Swap the dummy WhatsApp number for the real one here.

export const SITE = {
  email: "info@washermann.com",
  instagram: "https://www.instagram.com/washermann_africa",
  twitter: "https://x.com/washermann_",
  linkedin: "https://www.linkedin.com/company/washermann-africa/",
  facebook: "https://www.facebook.com/profile.php?id=61590357915442",
  whatsappNumber: "+2349049507121",
  phone: "0904 950 7121",
  address: "Prayer Estate, Festac Town, Lagos State",
};

// Vendor portal (a separate app). Set NEXT_PUBLIC_PORTAL_URL per environment
// (e.g. http://localhost:3007 in dev). The upsell/login links point here.
export const PORTAL_URL =
  process.env.NEXT_PUBLIC_PORTAL_URL || "https://vendor.washermann.com";
export const PORTAL_SIGNUP_URL = `${PORTAL_URL}/signup`;
export const PORTAL_SIGNIN_URL = `${PORTAL_URL}/login`;

/** Build a wa.me link with a pre-filled message. */
export function whatsappLink(message: string): string {
  return `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export const WHATSAPP_COMPANY_MESSAGE =
  "Hi Washermann, I'm interested in setting up Washermann for my team at [Company Name].";

// The 20 Local Government Areas of Lagos State.
export const LAGOS_AREAS = [
  "Agege",
  "Ajeromi-Ifelodun",
  "Alimosho",
  "Amuwo-Odofin",
  "Apapa",
  "Badagry",
  "Epe",
  "Eti-Osa",
  "Ibeju-Lekki",
  "Ifako-Ijaiye",
  "Ikeja",
  "Ikorodu",
  "Kosofe",
  "Lagos Island",
  "Lagos Mainland",
  "Mushin",
  "Ojo",
  "Oshodi-Isolo",
  "Shomolu",
  "Surulere",
  "Other",
];
