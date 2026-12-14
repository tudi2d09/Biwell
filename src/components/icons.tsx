/** Ikon garis untuk halaman pembeli dan toko. Semuanya hiasan: teks di sebelahnya yang menjelaskan. */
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

export function WhatsappIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1z" />
      <path d="M9 9.5c.3 1.8 1.7 3.4 3.6 4.2l1.2-1.1 1.7.8-.4 1.6c-3.1.2-6.6-2.8-6.9-6l1.6-.5.8 1.7z" fill="currentColor" stroke="none" />
    </Icon>
  );
}

/* ---- navigasi toko ---- */

export function OrdersIcon() {
  return (
    <Icon>
      <path d="M6 3.5h12v17l-3-1.8-3 1.8-3-1.8-3 1.8z" />
      <path d="M9.5 8.5h5M9.5 12.5h5" />
    </Icon>
  );
}

export function BottleIcon() {
  return (
    <Icon>
      <path d="M9 3.5h6v3H9zM9.5 6.5c0 2-3 2.5-3 5.5v6.5a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2V12c0-3-3-3.5-3-5.5" />
      <path d="M6.5 13.5h11" />
    </Icon>
  );
}

export function IngredientsIcon() {
  return (
    <Icon>
      <path d="M3.5 10h17l-1.6 8.2a2 2 0 0 1-2 1.6H7.1a2 2 0 0 1-2-1.6z" />
      <path d="M8 10l3-6M16 10l-3-6M10 13.5v3M14 13.5v3" />
    </Icon>
  );
}

export function HistoryIcon() {
  return (
    <Icon>
      <path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5" />
      <path d="M4 4v4.5h4.5M12 8v4.3l2.8 1.7" />
    </Icon>
  );
}

export function ReportIcon() {
  return (
    <Icon>
      <path d="M4 20h16M6.5 16.5v-5M12 16.5V5M17.5 16.5V9" />
    </Icon>
  );
}

export function SettingsIcon() {
  return (
    <Icon>
      <path d="M4 7.5h9M18 7.5h2M4 16.5h2M11 16.5h9" />
      <circle cx="15.5" cy="7.5" r="2.5" />
      <circle cx="8.5" cy="16.5" r="2.5" />
    </Icon>
  );
}

export function MoreIcon() {
  return (
    <Icon>
      <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.5" />
    </Icon>
  );
}

export function LogoutIcon() {
  return (
    <Icon>
      <path d="M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7M10.5 12H20M16.5 8.5L20 12l-3.5 3.5" />
    </Icon>
  );
}

/* ---- pesanan ---- */

export function PrintIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <Icon className={className}>
      <path d="M7 8.5V3.5h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 5 8.5h14a1.5 1.5 0 0 1 1.5 1.5v5.5A1.5 1.5 0 0 1 19 17h-2" />
      <path d="M7 14h10v6.5H7z" />
    </Icon>
  );
}

export function BellIcon({ off = false, className = "h-5 w-5" }: { off?: boolean; className?: string }) {
  return (
    <Icon className={className}>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4" />
      {off && <path d="M4 4l16 16" />}
    </Icon>
  );
}

export function ChevronIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <Icon className={className}>
      <path d="M6.5 9.5L12 15l5.5-5.5" />
    </Icon>
  );
}

export function TrashIcon() {
  return (
    <Icon className="h-5 w-5">
      <path d="M4.5 7h15M9.5 7V4h5v3M6.5 7l.8 13h9.4l.8-13M10.5 11v5M13.5 11v5" />
    </Icon>
  );
}

export function WarningIcon() {
  return (
    <Icon className="h-5 w-5">
      <path d="M12 4L2.8 19.5h18.4zM12 10v4.5M12 17v.01" />
    </Icon>
  );
}
