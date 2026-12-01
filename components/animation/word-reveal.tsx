type WordRevealProps = {
  as?: "h1" | "h2"
  text: string
  className?: string
  id?: string
}

/** Semantic, responsive word masks animated by the shared GSAP reveal surface. */
export function WordReveal({
  as: Tag = "h1",
  text,
  className,
  id,
}: WordRevealProps) {
  const words = text.trim().split(/\s+/)

  return (
    <Tag id={id} data-motion="wordReveal" className={className}>
      <span aria-hidden="true">
        {words.map((word, index) => (
          <span key={`${word}-${index}`} className="word-reveal-mask">
            <span className="word-reveal-word">{word}</span>
            {index < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
      <span className="sr-only">{text}</span>
    </Tag>
  )
}
