/** Ikon garis halaman pembeli. Semuanya hiasan: teks di sebelahnya yang menjelaskan. */
function Icon({ children, className = "h-6 w-6" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

export function MinusIcon() {
  return (
    <Icon>
      <path d="M5 12h14" />
    </Icon>
  );
}

export function PlusIcon() {
  return (
    <Icon>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}

export function CheckIcon() {
  return (
    <Icon className="h-4 w-4">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Icon>
  );
}

export function DownloadIcon() {
  return (
    <Icon className="h-5 w-5">
      <path d="M12 4v11M7.5 11L12 15.5 16.5 11M5 20h14" />
    </Icon>
  );
}

export function WhatsappIcon() {
  return (
    <Icon>
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1z" />
      <path d="M9 9.5c.3 1.8 1.7 3.4 3.6 4.2l1.2-1.1 1.7.8-.4 1.6c-3.1.2-6.6-2.8-6.9-6l1.6-.5.8 1.7z" fill="currentColor" stroke="none" />
    </Icon>
  );
}
