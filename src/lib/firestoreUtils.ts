import { updateDoc, setDoc } from "firebase/firestore";

/**
 * Recursively removes undefined fields from objects and arrays so Firestore never throws
 * "Unsupported field value: undefined".
 */
export const sanitizeFirestoreData = <T,>(data: T): T => {
  if (data === undefined) return null as any;
  if (data === null || typeof data !== "object") return data;
  if (Array.isArray(data)) {
    return data.map(item => sanitizeFirestoreData(item)) as any;
  }
  const result: any = {};
  for (const [key, val] of Object.entries(data)) {
    if (val !== undefined) {
      result[key] = sanitizeFirestoreData(val);
    }
  }
  return result;
};

export const safeUpdateDoc = async (docRef: any, data: any) => {
  try {
    const clean = sanitizeFirestoreData(data);
    await updateDoc(docRef, clean);
  } catch (err) {
    console.warn("safeUpdateDoc note:", err);
  }
};

export const safeSetDoc = async (docRef: any, data: any, options?: any) => {
  try {
    const clean = sanitizeFirestoreData(data);
    if (options) {
      await setDoc(docRef, clean, options);
    } else {
      await setDoc(docRef, clean);
    }
  } catch (err) {
    console.warn("safeSetDoc note:", err);
  }
};
