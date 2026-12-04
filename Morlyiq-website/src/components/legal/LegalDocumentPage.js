import LucideIcon from "@/components/LucideIcon";

const linkPattern = /(https?:\/\/[^\s]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/g;

function LinkedLine({ text }) {
  return text.split(linkPattern).map((part, index) => {
    if (!part) return null;

    if (part.startsWith("http://") || part.startsWith("https://")) {
      const punctuation = part.match(/[.,;:!?)]*$/)?.[0] ?? "";
      const url = punctuation ? part.slice(0, -punctuation.length) : part;
      return (
        <span key={`${part}-${index}`}>
          <a href={url}>{url}</a>{punctuation}
        </span>
      );
    }

    if (part.includes("@")) {
      return <a href={`mailto:${part}`} key={`${part}-${index}`}>{part}</a>;
    }

    return part;
  });
}

function LinkedText({ text }) {
  return text.split("\n").map((line, index) => (
    <span key={`${line}-${index}`}>
      {index > 0 && <br />}
      <LinkedLine text={line} />
    </span>
  ));
}

function LegalBlock({ block }) {
  if (block.type === "subheading") {
    return <h3>{block.text}</h3>;
  }

  if (block.type === "list") {
    return (
      <ul>
        {block.items.map((item) => (
          <li key={item}>
            <LucideIcon name="check" size={14} />
            <span><LinkedText text={item} /></span>
          </li>
        ))}
      </ul>
    );
  }

  return <p><LinkedText text={block.text} /></p>;
}

function LegalSection({ section }) {
  return (
    <section className="legal-section" id={section.id}>
      <h2>{section.title}</h2>
      {section.blocks.map((block, index) => (
        <LegalBlock block={block} key={`${block.type}-${block.text ?? block.items?.[0]}-${index}`} />
      ))}
    </section>
  );
}

export default function LegalDocumentPage({ document, icon }) {
  const { title, organization, effectiveDate, lastUpdated, website, email, sections, copyright } = document;

  return (
    <main className="legal-page">
      <section className="legal-hero">
        <span className="legal-glow legal-glow-left" />
        <span className="legal-glow legal-glow-right" />
        <div className="section-inner legal-hero-inner">
          <div className="legal-hero-copy">
            <span className="legal-label">{organization}</span>
            <h1>{title}</h1>
            <div className="legal-meta">
              <span><LucideIcon name="clock" size={16} /> Effective Date: {effectiveDate}</span>
              <span><LucideIcon name="calendar" size={16} /> Last Updated: {lastUpdated}</span>
            </div>
            <div className="legal-policy-contact">
              <a href={website}>Website: {website}</a>
              <a href={`mailto:${email}`}>Email: {email}</a>
            </div>
          </div>
          <div className="legal-hero-visual" aria-hidden="true">
            <span className="legal-visual-orbit"><i className="orbit-moving-dot is-mint" /></span>
            <div className="legal-document-stack legal-document-stack-back" />
            <div className="legal-document-card">
              <span><LucideIcon name={icon} size={40} /></span>
              <i /><i /><i /><i />
              <b>{organization}</b>
            </div>
          </div>
        </div>
      </section>

      <section className="legal-content-section">
        <div className="section-inner legal-content-layout">
          <aside className="legal-toc">
            <span>CONTENTS</span>
            <nav aria-label={`${title} sections`}>
              {sections.map((section) => (
                <a href={`#${section.id}`} key={section.id}>{section.title}</a>
              ))}
            </nav>
          </aside>

          <article className="legal-document">
            {sections.map((section) => <LegalSection section={section} key={section.id} />)}
            <p className="legal-copyright">{copyright}</p>
          </article>
        </div>
      </section>
    </main>
  );
}
