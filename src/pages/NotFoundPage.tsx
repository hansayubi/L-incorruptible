import { Link } from "react-router";
import { T } from "@/components/i18n/LangProvider";
import { usePageTitle } from "@/lib/meta";

export default function NotFoundPage() {
  usePageTitle("Not Found");
  return (
    <article className="text-center py-16">
      <p className="kicker">404</p>
      <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2">
        <T k="notfound.title" />
      </h1>
      <p className="italic text-olive mt-3"><T k="notfound.subtitle" /></p>
      <div className="rule-double mt-6 mb-8 max-w-md mx-auto" />
      <Link to="/" className="btn">
        <T k="notfound.link" />
      </Link>
    </article>
  );
}
