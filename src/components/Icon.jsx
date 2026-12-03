// Small line icons drawn inline (same 1.75 stroke everywhere, nothing loads from outside).
const PATHS = {
  bell: (<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>),
  logout: (<><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 16l4-4-4-4" /><path d="M14 12H4" /></>),
  arrow: (<><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>),
  back: (<><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></>),
  phone: (<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" />),
  pin: (<><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>),
  print: (<><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="1.5" /><path d="M7 14h10v7H7z" /></>),
  download: (<><path d="M12 4v11" /><path d="M7 10l5 5 5-5" /><path d="M4 20h16" /></>),
  check: (<path d="M5 12.5l4.5 4.5L19 7.5" />),
  x: (<><path d="M6 6l12 12" /><path d="M18 6L6 18" /></>),
  search: (<><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>),
  plus: (<><path d="M12 5v14" /><path d="M5 12h14" /></>),
  // cause pictures for the campaign cover bands
  education: (<><path d="M3 6.5c3-1.3 6-1.3 9 .5 3-1.8 6-1.8 9-.5V19c-3-1.3-6-1.3-9 .5-3-1.8-6-1.8-9-.5z" /><path d="M12 7v12.5" /></>),
  health: (<><path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z" /><path d="M7.5 12.5h2.5l1.2-2.2 1.8 4 1.2-1.8h2.3" /></>),
  food: (<><path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z" /><path d="M9 4.5c-.8 1 .8 2-.2 3.2M12.5 4c-.8 1 .8 2-.2 3.2M16 4.5c-.8 1 .8 2-.2 3.2" /></>),
  relief: (<><path d="M3 19L12 5l9 14z" /><path d="M12 5v14" /><path d="M9.5 19l2.5-5 2.5 5" /></>),
  water: (<><path d="M12 3.5s-6 6.6-6 10.6a6 6 0 0 0 12 0c0-4-6-10.6-6-10.6z" /><path d="M9 14.5a3 3 0 0 0 3 3" /></>),
};

export default function Icon({ name, size = 16, stroke = 1.75 }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
