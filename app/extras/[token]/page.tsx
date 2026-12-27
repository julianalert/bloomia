// Her own page: everything she has from Bloomia, and what she can still add.
// Reached from her Protocol, the confirmation page and our emails, by her private link.

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { FunnelHeader } from "@/components/site";
import { hasAddon, orderByToken } from "@/lib/extras";
import { ADDONS, AUDIO_FOLDER, AUDIO_TRACKS, PROGRAMS, dollars, isAddonId, isProgramId } from "@/lib/offers";
import { Arriving } from "./Arriving";
import { BuyButton } from "./BuyButton";
import "../extras.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your Bloomia", robots: { index: false, follow: false } };

export default async function ExtrasPage({
  params,
  searchParams,
}: {
  params: { token: string };
  searchParams: { added?: string; offer?: string };
}) {
  const order = await orderByToken(params.token);
  if (!order) notFound();

  const { token } = params;
  const { extras } = order;
  const partner = hasAddon(extras, "partner");
  const audio = hasAddon(extras, "audio");
  const program = extras.program;

  // Just paid for something that has not been recorded yet
  const added = searchParams.added ?? "";
  const arriving =
    (isAddonId(added) && !hasAddon(extras, added)) ||
    (isProgramId(added) && (added === "starter" ? !program : program !== "full"));

  const programOffer = !program ? PROGRAMS.full : program === "starter" ? PROGRAMS.rest : null;
  const nothingToAdd = partner && audio && !programOffer;
  // The smaller way into the program is shown only from a link that asks for it (the
  // "start with two weeks" email), as on the confirmation page: all eight weeks come first.
  const starterOffer = !program && searchParams.offer === "starter" ? PROGRAMS.starter : null;

  return (
    <>
      <FunnelHeader>
        <span className="secure">Your Bloomia</span>
      </FunnelHeader>
      <main className="flow extras">
        <div className="extras-wrap">
          <header className="extras-head">
            <h1>
              {order.name ? `${order.name}, everything` : "Everything"} you have <em>is here.</em>
            </h1>
            <p>Keep this page’s address private: anyone with it can open what is on it.</p>
          </header>

          {arriving && <Arriving />}

          <section className="panel extras-card">
            <h2>Yours</h2>
            <ul className="extras-list">
              <li>
                <div>
                  <b>Your Protocol</b>
                  <span>{order.hasProtocol ? "Your personalized plan, and your Doctor’s Brief." : "Being built. It will be ready in a few minutes."}</span>
                </div>
                {order.hasProtocol && (
                  <a className="ghost" href={`/protocol/${token}`}>
                    Open <Icon name="arrow" />
                  </a>
                )}
              </li>
              {program && (
                <li>
                  <div>
                    <b>{program === "full" ? PROGRAMS.full.name : PROGRAMS.starter.name}</b>
                    <span>Your sessions, your sleep diary and your sleep schedule.</span>
                  </div>
                  <a className="ghost" href={`/program/${token}`}>
                    Open <Icon name="arrow" />
                  </a>
                </li>
              )}
              {partner && (
                <li>
                  <div>
                    <b>{ADDONS.partner.name}</b>
                    <span>One page to print or send, written to them about what you told us.</span>
                  </div>
                  <a className="ghost" href={`/extras/${token}/partner`}>
                    Open <Icon name="arrow" />
                  </a>
                </li>
              )}
              {audio && (
                <li className="extras-audio">
                  <div>
                    <b>{ADDONS.audio.name}</b>
                    <span>Listen here, as often as you like. Headphones help.</span>
                  </div>
                  {AUDIO_TRACKS.map((track) => (
                    <figure key={track.file}>
                      <figcaption>
                        <b>{track.title}</b>
                        <span>{track.when}</span>
                      </figcaption>
                      <audio controls preload="none" src={`/audio/${AUDIO_FOLDER}/${track.file}`} />
                    </figure>
                  ))}
                </li>
              )}
            </ul>
          </section>

          {!nothingToAdd && (
            <section className="panel extras-card">
              <h2>Add to your plan</h2>
              <p className="muted">Each is one payment. No subscription, ever.</p>
              <ul className="extras-list extras-offers">
                {programOffer && (
                  <li>
                    <div>
                      <b>
                        {programOffer.name} <i>{dollars(programOffer.cents)}</i>
                      </b>
                      <span>
                        {program === "starter"
                          ? "Sessions 3 to 6: the wind-down, the 3am mind, adjusting your sleep schedule, and keeping it. They open on the same schedule, and your diary carries on."
                          : "Six sessions over eight weeks, a two-minute sleep diary, and a sleep schedule worked out from your own nights. It follows CBT-I, the approach sleep guidelines recommend first for insomnia."}
                      </span>
                    </div>
                    <BuyButton token={token} item={programOffer.id} label={`Add for ${dollars(programOffer.cents)}`} />
                  </li>
                )}
                {starterOffer && (
                  <li>
                    <div>
                      <b>
                        {starterOffer.name} <i>{dollars(starterOffer.cents)}</i>
                      </b>
                      <span>
                        Sessions 1 and 2 and the sleep diary: why you wake, the one getting-up time that anchors
                        everything, and the rules that make your bed a place for sleep again. Weeks 3 to 8 can be
                        added later for {dollars(PROGRAMS.rest.cents)}.
                      </span>
                    </div>
                    <BuyButton token={token} item={starterOffer.id} label={`Add for ${dollars(starterOffer.cents)}`} />
                  </li>
                )}
                {(["partner", "audio"] as const)
                  .filter((id) => !hasAddon(extras, id))
                  .map((id) => (
                    <li key={id}>
                      <div>
                        <b>
                          {ADDONS[id].name} <i>{dollars(ADDONS[id].cents)}</i>
                        </b>
                        <span>{ADDONS[id].pitch}</span>
                      </div>
                      <BuyButton token={token} item={id} label={`Add for ${dollars(ADDONS[id].cents)}`} />
                    </li>
                  ))}
              </ul>
            </section>
          )}

          <p className="extras-foot">
            Questions, or something not showing? Write to <a href="mailto:hello@getbloomia.com">hello@getbloomia.com</a>.
            Bloomia provides evidence-informed lifestyle and wellness guidance. It is not a substitute for medical advice.
          </p>
        </div>
      </main>
    </>
  );
}
