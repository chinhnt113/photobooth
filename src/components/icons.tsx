// Line icons drawn for this app on a 24 px grid. Colour and stroke come from the `.icon` rule in styles.css.
const PATHS = {
  flip: 'M4 12a8 8 0 0 1 13.7-5.7L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.7L4 15.5M4 20v-4.5h4.5',
  mirror: 'M12 3v18M9 7 3 17h6zM15 7l6 10h-6z',
  upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  download: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  close: 'M6 6l12 12M18 6 6 18',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  zoomIn: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.9-4.9M7.5 10.5h6M10.5 7.5v6',
  zoomOut: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.9-4.9M7.5 10.5h6',
  reset: 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4.5 8.8M4.5 4.3v4.5H9',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5.5M14 11v5.5',
}

/** The small cloud that keeps an empty or broken screen company. Decorative: the text beside it says what happened. */
export function Mascot() {
  return (
    <svg className="mascot" viewBox="0 0 96 72" aria-hidden="true">
      <path className="mascot-body" d="M24 62a18 18 0 0 1-3-35.7A24 24 0 0 1 66 20a22 22 0 0 1 6 42z" />
      <ellipse className="mascot-cheek" cx="29" cy="49" rx="5" ry="3.2" />
      <ellipse className="mascot-cheek" cx="67" cy="49" rx="5" ry="3.2" />
      <circle cx="38" cy="42" r="3.2" />
      <circle cx="58" cy="42" r="3.2" />
      <path className="mascot-smile" d="M43 48q5 5 10 0" />
    </svg>
  )
}

/** Decorative only: the button around it carries the label. */
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
