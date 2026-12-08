import type { ReactNode } from "react";
import { Link as RRLink, NavLink as RRNavLink, type LinkProps, type NavLinkProps } from "react-router";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import { LIMITED, isOpenPath } from "@/lib/launch";

// Pengganti `Link`/`NavLink` react-router yang sadar MODE PELUNCURAN TERBATAS (src/lib/launch.ts):
// tujuan yang belum dibuka → teks redup, tidak bisa diklik/difokus, bertooltip "Coming soon". Selain itu = Link biasa.
// `<Locked>` = hal yang sama untuk TOMBOL (musik, Settings, bahasa, cetak, dll.).

const toPath = (to: LinkProps["to"]): string => (typeof to === "string" ? to : (to.pathname ?? ""));

function Off({ className, children, block = false }: { className?: string; children: ReactNode; block?: boolean }) {
  const { lang } = useLang();
  const Tag = block ? "div" : "span";
  return (
    <Tag aria-disabled="true" title={DICT[lang]["launch.soon"]} className={`site-off ${className ?? ""}`}>
      {children}
    </Tag>
  );
}

export function Link(props: LinkProps) {
  if (isOpenPath(toPath(props.to))) return <RRLink {...props} />;
  return <Off className={props.className}>{props.children}</Off>;
}

export function NavLink(props: NavLinkProps) {
  if (isOpenPath(toPath(props.to))) return <RRNavLink {...props} />;
  const state = { isActive: false, isPending: false, isTransitioning: false };
  const className = typeof props.className === "function" ? props.className(state) : props.className;
  const children = typeof props.children === "function" ? props.children(state) : props.children;
  return <Off className={className}>{children}</Off>;
}

/** Tombol yang dimatikan saat LIMITED: tetap terlihat (redup) tapi tidak bisa diklik maupun difokus (`inert`). */
export function Locked({ children, block = false }: { children: ReactNode; block?: boolean }) {
  if (!LIMITED) return <>{children}</>;
  return (
    <Off block={block} className={block ? "" : "inline-flex"}>
      <span inert className="contents">{children}</span>
    </Off>
  );
}
