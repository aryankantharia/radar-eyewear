import { useFaceProfile } from '../contexts/FaceProfileContext';
export function Privacy() {
  const {profile, clearProfile} = useFaceProfile();
  return <article className="mx-auto max-w-2xl space-y-6 px-5 py-14 text-sm leading-relaxed text-ink-700">
    <h1 className="font-display text-4xl text-ink">Your face. Your data.</h1>
    <p>You control your camera and saved face profile. Here is how Radar handles your information.</p>
    <h2 className="text-lg font-semibold">Camera and estimates</h2>
    <p>The camera runs only while a scan or live try-on is open. Frames are processed in memory in your browser; this app does not upload or save camera images. MediaPipe code, WASM, and model files are downloaded from Google/jsDelivr. These providers receive normal resource requests, not your camera feed.</p>
    <p>Face shape, colour, and size are heuristic estimates affected by lighting and camera angle. Match scores are styling suggestions, not probabilities. Do not use these measurements as a prescription or a professional fitting.</p>
    <h2 className="text-lg font-semibold">What is saved</h2>
    <p>Your cart and, with your consent, saved face profile stay in this browser. Your account and order history are stored on the server. Access tokens stay in memory; an HttpOnly cookie restores your session. To find matching frames, Radar temporarily receives your estimated face shape, width, and undertone. It does not store the face profile. Camera images are never sent.</p>
    <p>Checkout stores your submitted contact details, address, order items, and totals on the server. A temporary request ID and payload hash are kept in this tab to make retries safe; your address is not copied into that retry metadata. Checkout is in test mode: no payment is taken, no email is sent, and nothing ships. Use sample contact details and the supplied test card. Card numbers and CVCs are not sent or stored.</p>
    <h2 className="text-lg font-semibold">Delete your data</h2>
    <p>Delete your saved face profile below. Deactivating your account disables sign-in and revokes its refresh sessions; account details and submitted order records are retained. It does not erase those records. Clearing your browser's site data removes only the information held in that browser.</p>
    <button disabled={!profile} onClick={clearProfile} className="rounded-full border border-error px-5 py-3 font-semibold text-error disabled:opacity-50">{profile ? 'Delete saved face profile' : 'No face profile saved'}</button>
  </article>;
}
