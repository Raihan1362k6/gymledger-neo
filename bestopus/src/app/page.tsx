import { AppPreview } from "@/components/app-preview";
import { Stage } from "@/components/stage";
import { LOGIN_URL, REGISTER_URL } from "@/lib/site";

export default function HomePage() {
  return (
    <>
      <header className="nav">
        <div className="wrap">
          <a className="brand" href="#top" aria-label="GymLedger Neo, back to top">
            <span className="mark">GL</span>
            <span>GymLedger</span>
          </a>
          <nav aria-label="Main">
            <a className="nav-link" href="#features">
              Features
            </a>
            <a className="nav-link" href="#preview">
              Preview
            </a>
            <a className="btn btn-small btn-quiet" href={LOGIN_URL}>
              Sign in
            </a>
            <a className="btn btn-small btn-primary nav-create" href={REGISTER_URL}>
              Create your gym
            </a>
          </nav>
        </div>
      </header>

      <main id="top">
        <Stage />
        <AppPreview />

        <section className="renewal">
          <div className="wrap">
            <div className="renewal-head">
              <h2>One renewal, start to finish.</h2>
              <p>
                Arjun’s monthly plan is about to run out. Here is what he sees, and what lands in
                your books.
              </p>
            </div>

            <ol className="flow">
              <li>
                <div className="flow-art">
                  <div className="chat">
                    <p className="chat-head">
                      <span className="mark">GL</span> Iron Forge Fitness
                    </p>
                    <p className="bubble">
                      Hi Arjun, your Monthly plan at Iron Forge Fitness ends in 3 days. Renew at the
                      front desk to keep training.
                    </p>
                    <p className="bubble bubble-reply">Can I renew from Monday?</p>
                  </div>
                </div>
                <h3>The reminder goes out</h3>
                <p>His name, plan and days left are filled in from the member list.</p>
              </li>
              <li>
                <div className="flow-art">
                  <div className="printer">
                    <div className="slot" />
                    <div className="paper-window">
                      <div className="paper">
                        <p className="paper-gym">Iron Forge Fitness</p>
                        <dl>
                          <div>
                            <dt>Receipt</dt>
                            <dd>#GL-150</dd>
                          </div>
                          <div>
                            <dt>Received from</dt>
                            <dd>Arjun Nair</dd>
                          </div>
                          <div>
                            <dt>For</dt>
                            <dd>Monthly plan</dd>
                          </div>
                          <div>
                            <dt>Method</dt>
                            <dd>UPI</dd>
                          </div>
                          <div className="paper-total">
                            <dt>Amount</dt>
                            <dd>₹1,200</dd>
                          </div>
                        </dl>
                        <div className="barcode" aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                </div>
                <h3>The payment gets a number</h3>
                <p>The receipt is saved, the due is cleared and the new expiry date is set.</p>
              </li>
              <li>
                <div className="flow-art">
                  <div className="door">
                    <span className="door-ring" aria-hidden="true">
                      <svg viewBox="0 0 48 48" width="48" height="48" fill="none">
                        <path d="M12 25.5 20.5 34 37 15" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <p className="door-name">Arjun Nair</p>
                    <p className="door-state">Monthly, active</p>
                  </div>
                </div>
                <h3>The door lets him in</h3>
                <p>He scans at the entrance and his visit shows up in today’s check-ins.</p>
              </li>
            </ol>
          </div>
        </section>

        <section className="close">
          <div className="wrap">
            <h2>Put your gym on the books.</h2>
            <p>
              Your workspace opens with demo data already inside, so there is something to explore
              from the first minute.
            </p>
            <div className="actions">
              <a className="btn btn-primary" href={REGISTER_URL}>
                Create your gym
              </a>
              <a className="btn btn-quiet" href={LOGIN_URL}>
                Sign in
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap">
          <span>GymLedger Neo</span>
          <span>Demo mode keeps your data in your own browser.</span>
        </div>
      </footer>
    </>
  );
}
