import { cache } from "react";
import { auth } from "@/lib/auth";

/**
 * Déduplique les appels à `auth()` (et donc au callback JWT/BDD)
 * entre le layout et la page pendant un même rendu serveur.
 */
export const getSession = cache(auth);
