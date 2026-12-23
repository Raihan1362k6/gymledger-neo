import { links } from "@/lib/site";

/** The gym packs itself away and the ledger shuts while this scrolls in. */
export function Closing() {
  return (
    <section id="start" className="closing">
      <div className="closing-foot">
        <div className="split">
          <h2>Closing time. The books are already done.</h2>
          <div>
            <p>
              Your workspace opens with a demo gym inside, so you can try
              everything before you add your first member. No card needed.
            </p>
            <div className="actions">
              <a className="button button-primary" href={links.signUp}>
                Start your gym
              </a>
              <a className="button button-quiet" href={links.signIn}>
                Sign in
              </a>
            </div>
          </div>
        </div>
        <footer className="footer">
          <span>GymLedger Neo</span>
          <a href="#film">Back to opening time</a>
        </footer>
      </div>
    </section>
  );
}
