/** The three line icons of the sign-in screen. Same strokes as the approved mockup. */
function Drawing({ path }: { path: string }) {
  return (
    <svg className="faro-ico" viewBox="0 0 32 32" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export function FaceIcon() {
  return (
    <Drawing path="M3 10V6a3 3 0 0 1 3-3h4M22 3h4a3 3 0 0 1 3 3v4M29 22v4a3 3 0 0 1-3 3h-4M10 29H6a3 3 0 0 1-3-3v-4M11 12v2M21 12v2M16 12v5h-1.500M11 21q5 4 10 0" />
  );
}

export function KeyIcon() {
  return <Drawing path="M4 16a6 6 0 1 0 12 0a6 6 0 1 0-12 0M16 16h13v5M24 16v4" />;
}

export function DoorIcon() {
  return <Drawing path="M13 4h14v24H13M4 16h15M14 11l5 5-5 5" />;
}
