import { Icon } from "@/components/icons";
import { Bloom } from "@/components/illustrations";
import { ASSESSMENT_PATH } from "@/lib/blog";

/**
 * The one call to action of a post, after the article: the free assessment.
 * No price and no pressure here: the reader came for an answer, and the assessment is
 * the next useful thing, not a condition for it.
 */
export function AssessmentCta() {
  return (
    <aside className="blog-cta tint-3" aria-labelledby="blog-cta-title">
      <Bloom />
      <p className="eyebrow">The free check</p>
      <p className="blog-cta-title" id="blog-cta-title">
        This is the general picture. <em>Yours is more specific.</em>
      </p>
      <p className="blog-cta-body">
        Answer a few questions about what you are living with: your symptoms, your sleep, your days. It takes about
        2 minutes and it is free. At the end you see what your answers point to, and a plan built around them if you
        want one.
      </p>
      <a className="main" href={ASSESSMENT_PATH}>
        Find my starting point <Icon name="arrow" />
      </a>
      <p className="blog-cta-note">Not a diagnosis, and not a substitute for your doctor.</p>
    </aside>
  );
}
