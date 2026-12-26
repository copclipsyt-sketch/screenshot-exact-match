import { Fragment, useState } from "react";

import markAsset from "@/assets/jwt-smith-mark.png.asset.json";
import sonanceAsset from "@/assets/sonance-mark.png.asset.json";
import verixaAsset from "@/assets/verixa-mark.png.asset.json";
import vyronAsset from "@/assets/vyron-mark.png.asset.json";

import { ContactForm } from "./ContactForm";
import {
  COMPANY,
  FACTS,
  FAQS,
  FOUNDERS,
  GENERAL_TOPIC,
  LAUNCH_TAG,
  MANIFESTO,
  PRIVACY_NOTE,
  PRODUCTS,
  ROLES,
  type Product,
  type ProductId,
} from "./content";

const LOGOS: Record<ProductId, string> = {
  sonance: sonanceAsset.url,
  vyron: vyronAsset.url,
  verixa: verixaAsset.url,
};

/** Manifesto words; the ones written between *asterisks* take the accent style. */
const WORDS = MANIFESTO.split(" ").map((raw, i) => ({
  id: `${String(i)}-${raw}`,
  text: raw.replaceAll("*", ""),
  accent: raw.includes("*"),
}));

const MARQUEE = [...PRODUCTS.map((p) => p.name), LAUNCH_TAG];
const pad = (n: number) => String(n).padStart(2, "0");

function SectionHead({ index, title }: { index: string; title: string }) {
  return (
    <div className="section-head">
      <span className="label">{index}</span>
      <span className="label">{title}</span>
    </div>
  );
}

function MarqueeGroup() {
  return (
    <span className="display">
      {MARQUEE.map((word) => (
        <Fragment key={word}>
          {word}
          <i />
        </Fragment>
      ))}
    </span>
  );
}

function Chapter({ product }: { product: Product }) {
  return (
    <section className={`chapter chapter--${product.id}`} id={product.id} aria-labelledby={`${product.id}-name`}>
      <div className="chapter-copy">
        <div className="chapter-top">
          <div className="chapter-num">
            <b>{product.index}</b>
            <span className="label">/ {pad(PRODUCTS.length)} · {product.category}</span>
          </div>
          <span className="label chapter-tag">{LAUNCH_TAG}</span>
        </div>
        <div>
          <div className="chapter-name">
            <img src={LOGOS[product.id]} alt={`${product.name} logo`} width={68} height={68} loading="lazy" />
            <h2 className="display" id={`${product.id}-name`}>
              {product.name}
            </h2>
          </div>
          <p className="display chapter-hl">
            {product.headline.map((line) => (
              <span className="line" key={line.map((s) => s.text).join("")}>
                <span>
                  {line.map((seg) =>
                    seg.accent ? (
                      <span className="accent" key={seg.text}>
                        {seg.text}
                      </span>
                    ) : (
                      <Fragment key={seg.text}>{seg.text}</Fragment>
                    ),
                  )}
                </span>
              </span>
            ))}
          </p>
          <p className="chapter-body">{product.body}</p>
          <ul className="chapter-points">
            {product.points.map((point) => (
              <li key={point} className="label">
                {point}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="stage chapter-stage" data-stage={product.id} data-cursor="DRAG">
        <canvas aria-hidden="true" />
      </div>
    </section>
  );
}

export function SitePage() {
  const [topic, setTopic] = useState(GENERAL_TOPIC);

  return (
    <div className="site">
      <div className="loader" aria-hidden="true">
        <span className="label">{COMPANY}</span>
        <span className="display loader-count">000</span>
      </div>
      <div className="grain" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      <div className="cursor" aria-hidden="true">
        <span />
      </div>

      <header className="nav">
        <a className="nav-brand" href="#top">
          <img src={markAsset.url} alt="" width={36} height={36} />
          <span className="label">{COMPANY}</span>
        </a>
        <nav className="nav-links" aria-label="Sections">
          <a className="label" href="#products">
            Products
          </a>
          <a className="label" href="#founders">
            Founders
          </a>
          <a className="label" href="#faq">
            FAQ
          </a>
          <a className="label nav-join" href="#contact">
            Join us
          </a>
        </nav>
      </header>

      <main>
        <section className="hero" id="top">
          <div className="stage hero-stage" data-stage="hero" data-cursor="DRAG">
            <canvas aria-hidden="true" />
          </div>
          <p className="label hero-tag">{LAUNCH_TAG}</p>
          <h1 className="display hero-title">
            <span className="line">
              <span>Building</span>
            </span>{" "}
            <span className="line">
              <span className="accent">intelligent</span>
            </span>{" "}
            <span className="line">
              <span>products</span>
            </span>
          </h1>
          <div className="hero-meta">
            <p>
              {COMPANY} is a cybersecurity-led product company building {PRODUCTS.map((p) => p.name).join(", ")}.
            </p>
            <div className="hero-cta">
              <a className="btn btn--solid" href="#products" data-magnetic>
                See the products
              </a>
              <a className="btn btn--line" href="#contact" data-magnetic>
                Join us
              </a>
            </div>
          </div>
        </section>

        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            <MarqueeGroup />
            <MarqueeGroup />
          </div>
        </div>

        <div className="chapters" id="products">
          {PRODUCTS.map((product) => (
            <Chapter key={product.id} product={product} />
          ))}
        </div>

        <section className="section manifesto" id="manifesto">
          <SectionHead index="01" title="Manifesto" />
          <p>
            {WORDS.map((w) => (
              <Fragment key={w.id}>
                <span className={w.accent ? "w accent" : "w"}>{w.text}</span>{" "}
              </Fragment>
            ))}
          </p>
        </section>

        <section className="section" id="at-a-glance">
          <SectionHead index="02" title="At a glance" />
          <h2 className="display section-title mask" data-reveal>
            <span>At a glance</span>
          </h2>
          <dl className="facts" data-reveal>
            {FACTS.map((fact) => (
              <div key={fact.label}>
                <dt className="label">{fact.label}</dt>
                <dd className="fact-value">{fact.value}</dd>
                <dd className="fact-detail">{fact.detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="section" id="founders">
          <SectionHead index="03" title="Founders" />
          <h2 className="display section-title mask" data-reveal>
            <span>Founders</span>
          </h2>
          <div className="founders">
            {FOUNDERS.map((founder, i) => (
              <article key={founder.id} className={i === 0 ? "founder founder--ink" : "founder"} data-reveal>
                <div className="founder-top">
                  <span className="display founder-initials" aria-hidden="true">
                    {founder.initials}
                  </span>
                  <span className="label">{founder.role}</span>
                </div>
                <h3 className="display">{founder.name}</h3>
                <p className="accent founder-alias">aka {founder.alias}</p>
                <ul>
                  {founder.focus.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <div className="founder-foot">
                  {founder.note ? <span className="label">{founder.note}</span> : null}
                  {founder.link ? (
                    <a className="label" href={founder.link.href} target="_blank" rel="noopener noreferrer">
                      {founder.link.label} ↗
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="section" id="join">
          <SectionHead index="04" title="Join us" />
          <h2 className="display section-title mask" data-reveal>
            <span>Open roles</span>
          </h2>
          <div className="roles">
            {ROLES.map((role, i) => (
              <a key={role} className="role" href="#contact" data-cursor="APPLY" onClick={() => setTopic(role)}>
                <span className="label">{pad(i + 1)}</span>
                <span className="display role-name">{role}</span>
                <span className="label role-go">Apply →</span>
              </a>
            ))}
          </div>
        </section>

        <section className="section faq" id="faq">
          <div>
            <SectionHead index="05" title="FAQ" />
            <h2 className="display section-title mask" data-reveal>
              <span>Questions</span>
            </h2>
          </div>
          <div className="faq-list">
            {FAQS.map((faq) => (
              <details key={faq.q}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="section contact" id="contact">
          <div>
            <SectionHead index="06" title="Contact" />
            <h2 className="display section-title">
              Build <span className="accent">with</span> us
            </h2>
            <p className="contact-note">
              Pick what you are applying for and tell us about your work. Your application is saved and read by the
              founders.
            </p>
          </div>
          <ContactForm topic={topic} onTopic={setTopic} />
        </section>
      </main>

      <footer className="footer">
        <div className="footer-row">
          <p className="label">
            {COMPANY} · {LAUNCH_TAG}
          </p>
          <nav className="footer-links" aria-label="Footer">
            <a className="label" href="#products">
              Products
            </a>
            <a className="label" href="#founders">
              Founders
            </a>
            <a className="label" href="#faq">
              FAQ
            </a>
            <a className="label" href="#contact">
              Contact
            </a>
          </nav>
        </div>
        <p className="label footer-note">{PRIVACY_NOTE}</p>
        <div className="footer-giant" aria-hidden="true">
          <span className="display">JWT SMITH</span>
        </div>
      </footer>
    </div>
  );
}
