/* Opening the camera for barcodes.

   openCamera() has to be called by the tap itself, before anything is waited for: after one "Don't Allow" an iPhone only asks again when a tap wants the camera,
   and turns down everything else without a word. Resolves to { stream, stop }, or rejects with an Error whose message is 'refused', 'missing' or 'busy'. */
const KIND = { NotAllowedError: 'refused', SecurityError: 'refused', NotFoundError: 'missing', OverconstrainedError: 'missing', NotSupportedError: 'missing' };
export async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('missing');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    return { stream, stop: () => stream.getTracks().forEach(t => t.stop()) };
  } catch (e) { throw new Error(KIND[e.name] || 'busy'); }
}
