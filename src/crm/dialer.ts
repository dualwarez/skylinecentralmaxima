/** Hands a number to the phone's own dialer without showing it on the page. */
export function openDialer(phone: string) {
  window.location.assign(`tel:+91${phone}`);
}
