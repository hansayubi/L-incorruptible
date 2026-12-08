import { Link } from "@/components/SiteLink";
import { T } from "@/components/i18n/LangProvider";
import { usePageTitle } from "@/lib/meta";

export default function NotFoundPage() {
  usePageTitle("Not Found");
  return (
    <article className="text-center py-16">
      <p className="kicker">404</p>
      <h1 className="type-page-title font-display mt-2">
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
