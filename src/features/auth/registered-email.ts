// Carries a just-registered email to the sign-in page in memory, so it never appears in the URL.
// A full reload drops it, and the sign-in page then simply starts empty.
let registeredEmail: string | null = null;

export function setRegisteredEmail(email: string) {
  registeredEmail = email;
}

export function peekRegisteredEmail() {
  return registeredEmail;
}

export function clearRegisteredEmail() {
  registeredEmail = null;
}
