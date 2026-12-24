import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using NodeBN, the WhatsApp online-store platform for Brunei sellers.",
};

const EMAIL = "nodebrunei@gmail.com";

const sections: LegalSection[] = [
  {
    id: "introduction",
    title: "Introduction",
    body: (
      <>
        <p>
          Welcome to NodeBN (&ldquo;we&rdquo;, &ldquo;us&rdquo; or &ldquo;our&rdquo;), a WhatsApp-based e-commerce platform that lets businesses create
          online stores where customers can order easily. By accessing or using NodeBN&apos;s services (the &ldquo;Services&rdquo;), you (the
          &ldquo;Merchant&rdquo;, &ldquo;you&rdquo; or &ldquo;your&rdquo;) agree to be bound by these Terms of Service (the &ldquo;Terms&rdquo;). If you do not
          agree to these Terms, please stop using the Services.
        </p>
        <p>
          NodeBN provides a technology platform that connects Merchants with Customers through WhatsApp messaging, to make taking orders and
          collecting payment simpler. Payments for orders are made directly between Customers and Merchants (see section 5).
        </p>
      </>
    ),
  },
  {
    id: "definitions",
    title: "Definitions",
    body: (
      <ul>
        <li><b>Merchant:</b> an individual or business operating a store on NodeBN.</li>
        <li><b>Store:</b> the online shop a Merchant creates on NodeBN.</li>
        <li><b>Customer:</b> an individual buying products through a Merchant&apos;s Store.</li>
        <li><b>Order:</b> a purchase request placed by a Customer.</li>
        <li><b>Payment Method:</b> bank transfer or cash upon delivery, paid directly by the Customer to the Merchant.</li>
        <li><b>Subscription Fee:</b> the fee a Merchant pays for a paid NodeBN plan.</li>
        <li><b>Business Day:</b> Monday to Friday, excluding Brunei public holidays.</li>
      </ul>
    ),
  },
  {
    id: "services",
    title: "Services provided",
    body: (
      <ul>
        <li>
          <b>Store management:</b> tools to create and customise one online store per Merchant: products, categories, stock levels, delivery
          options, promo codes and payment methods, within the limits of the Merchant&apos;s plan.
        </li>
        <li>
          <b>Order processing:</b> an order dashboard for Merchants, with orders sent to the Merchant on WhatsApp, and new-order notifications on
          the Merchant&apos;s phone on paid plans.
        </li>
        <li><b>Payment options:</b> bank transfer and cash upon delivery, paid directly to the Merchant.</li>
        <li>
          <b>Plans and support:</b> a Free plan and the paid Pro and Business plans, with higher limits, new-order phone alerts, a sales summary,
          a verified tick for verified stores and no NodeBN branding, as shown on the plan page. Support by WhatsApp and email, with priority
          support on the Business plan.
        </li>
        <li>
          <b>Store listing:</b> Stores may be listed on NodeBN&apos;s Discover page and shown on the NodeBN homepage. A Merchant can turn off
          &ldquo;Show in Discover&rdquo; in their store settings, which also removes the Store from the homepage.
        </li>
      </ul>
    ),
  },
  {
    id: "eligibility",
    title: "Merchant eligibility and registration",
    body: (
      <>
        <p>To register and operate a store on NodeBN, Merchants must:</p>
        <ul>
          <li>be at least 18 years of age, or a legally recognised business;</li>
          <li>provide accurate and verifiable business information;</li>
          <li>verify their email address using the link NodeBN sends after sign-up;</li>
          <li>keep their business active and their contact information valid.</li>
        </ul>
        <h3>Compliance obligations</h3>
        <p>
          Merchants are solely responsible for making sure their products, services and business practices comply with all applicable Brunei laws,
          regulations and industry standards. This includes, but is not limited to, consumer protection laws, product safety standards and fair
          trading practices.
        </p>
      </>
    ),
  },
  {
    id: "payments",
    title: "Payment terms",
    body: (
      <>
        <h3>5.1 Supported payment methods</h3>
        <p>
          Customers pay Merchants directly. NodeBN does not process, collect, hold or transfer payments for orders. Merchants choose which of the
          following methods to offer in their Store:
        </p>
        <ul>
          <li><b>Bank transfer</b> from the Customer to the Merchant&apos;s own account: BIBD (Bank Islam Brunei Darussalam), BIBD VCard, Baiduri Bank, TAIB (Tabung Amanah Islam Brunei) or Standard Chartered Brunei.</li>
          <li>
            <b>Cash upon delivery:</b> the Customer pays the Merchant, or the Merchant&apos;s delivery person, in cash when the order is delivered.
            Delivery fees are set by the Merchant.
          </li>
        </ul>
        <h3>5.2 How an order works</h3>
        <ol>
          <li>The Customer places an order through the Merchant&apos;s Store and chooses a payment method.</li>
          <li>The order details are sent to the Merchant on WhatsApp.</li>
          <li>For bank transfer, the Customer transfers the payment to the Merchant&apos;s account and sends the receipt to the Merchant on WhatsApp.</li>
          <li>The Merchant confirms payment and fulfils the order.</li>
        </ol>
        <h3>5.3 Fees</h3>
        <ul>
          <li>NodeBN does not charge a fee on orders or payments between Customers and Merchants.</li>
          <li>Merchants may pay a Subscription Fee for a paid NodeBN plan, as shown on the plan page at the time of purchase.</li>
          <li>
            Each plan&apos;s limits (products, categories, delivery options, promo codes and payment methods) and features are those shown on the
            plan page at the time of purchase. Every plan includes one store.
          </li>
          <li>On paid plans, &ldquo;Powered by NodeBN&rdquo; is not shown on the Merchant&apos;s store or in WhatsApp order messages.</li>
          <li>Paid plans are paid monthly or yearly by bank transfer, and are activated after NodeBN confirms the Merchant&apos;s payment.</li>
          <li>New Merchants may receive a free trial of a paid plan for the period shown at sign-up. No payment is taken for a trial, and it ends by itself.</li>
          <li>
            If a paid plan or trial ends and is not renewed, the store moves to the Free plan. The store stays online and Customers can still place
            orders, but the Merchant can&apos;t add more items than the Free plan allows until they remove some or upgrade.
          </li>
          <li>Any bank charges for a transfer are set by the bank and are not collected by NodeBN.</li>
        </ul>
        <h3>5.4 Payment disputes</h3>
        <p>
          <b>Merchant responsibility:</b> Merchants are responsible for confirming that payment has been received before fulfilling an order, and
          for handling refunds to their Customers.
        </p>
        <p>
          <b>NodeBN&apos;s role:</b> because NodeBN does not hold order payments, it cannot reverse or refund them. NodeBN may help Customers and
          Merchants communicate to resolve a dispute.
        </p>
        <h3>5.5 Payment security</h3>
        <ul>
          <li>NodeBN does not collect or store card details or bank login details.</li>
          <li>
            Merchant account numbers and account holder names are shown at checkout so Customers can pay; Merchants should only add accounts they
            are willing to share.
          </li>
          <li>Customers should only transfer money to the account shown in the Merchant&apos;s Store.</li>
        </ul>
      </>
    ),
  },
  {
    id: "merchant-responsibilities",
    title: "Merchant responsibilities",
    body: (
      <>
        <h3>Products and services</h3>
        <ul>
          <li>Provide accurate product descriptions, pricing and availability.</li>
          <li>Keep advertising and marketing truthful.</li>
          <li>Make sure products meet quality and safety standards.</li>
          <li>Honour all published prices and promotional offers.</li>
        </ul>
        <h3>Order fulfilment</h3>
        <ul>
          <li>Process orders within reasonable timeframes.</li>
          <li>Give accurate delivery estimates.</li>
          <li>Keep stock levels accurate.</li>
          <li>Handle returns and refunds professionally.</li>
        </ul>
        <h3>Customer service</h3>
        <ul>
          <li>Respond to customer enquiries within 24 hours.</li>
          <li>Resolve disputes and complaints promptly.</li>
          <li>Communicate professionally.</li>
          <li>Keep Customers updated on their order status.</li>
        </ul>
        <h3>Security and compliance</h3>
        <ul>
          <li>Keep account access and passwords secure.</li>
          <li>Report unauthorised account activity immediately.</li>
          <li>Comply with Brunei laws and regulations.</li>
          <li>Protect customer data and privacy.</li>
        </ul>
      </>
    ),
  },
  {
    id: "prohibited",
    title: "Prohibited activities",
    body: (
      <>
        <p>The following are strictly prohibited on NodeBN:</p>
        <ul>
          <li>selling illegal, counterfeit or prohibited items;</li>
          <li>misleading customers about product quality or availability;</li>
          <li>violating the intellectual property rights of others;</li>
          <li>using the platform for fraudulent or deceptive activities;</li>
          <li>circumventing payment processes or attempting to avoid fees.</li>
        </ul>
        <p>
          <b>Consequences:</b> violating these prohibitions may result in immediate account suspension, removal of listings, forfeiture of fees and
          possible legal action.
        </p>
      </>
    ),
  },
  {
    id: "intellectual-property",
    title: "Intellectual property",
    body: (
      <>
        <p><b>NodeBN&apos;s rights:</b> NodeBN keeps all intellectual property rights to the platform, including its software, logos, trademarks and technology.</p>
        <p><b>Merchant&apos;s rights:</b> Merchants keep ownership of their product images, descriptions and branding.</p>
        <p>
          <b>Licence:</b> by using NodeBN, Merchants give NodeBN a limited licence to display and distribute their content to operate the platform,
          including on the Merchant&apos;s Store, the Discover page and the NodeBN homepage.
        </p>
      </>
    ),
  },
  {
    id: "termination",
    title: "Termination",
    body: (
      <>
        <p><b>By the Merchant:</b> Merchants may terminate their account with 30 days&apos; written notice to NodeBN.</p>
        <p><b>By NodeBN:</b> NodeBN may terminate accounts immediately for violations of these Terms.</p>
        <p><b>Settlement:</b> on termination, Merchants must settle all outstanding Subscription Fees and complete or refund any open Customer orders.</p>
      </>
    ),
  },
  {
    id: "liability",
    title: "Limitation of liability",
    body: (
      <>
        <p><b>Scope:</b> NodeBN&apos;s liability is limited to direct damages only, excluding indirect, incidental or consequential losses.</p>
        <p><b>Maximum liability:</b> limited to the total Subscription Fees paid by the Merchant in the preceding 3 months.</p>
        <p><b>Third parties:</b> NodeBN is not liable for bank transfer failures or delays, third-party service interruptions or other external factors.</p>
      </>
    ),
  },
  {
    id: "indemnification",
    title: "Indemnification",
    body: (
      <>
        <p>Merchants agree to indemnify, defend and hold NodeBN harmless from any claims, damages or liabilities arising from:</p>
        <ul>
          <li>product defects or safety issues;</li>
          <li>customer disputes or legal claims;</li>
          <li>violation of applicable laws or regulations;</li>
          <li>misuse of the platform or Services.</li>
        </ul>
      </>
    ),
  },
  {
    id: "privacy",
    title: "Data privacy",
    body: (
      <ul>
        <li>NodeBN complies with Brunei&apos;s personal data protection laws.</li>
        <li>Customer data is used only to process orders.</li>
        <li>Merchants are responsible for their own data practices.</li>
        <li>See our <Link href="/legal/privacy-policy">Privacy Policy</Link> for details.</li>
      </ul>
    ),
  },
  {
    id: "disputes",
    title: "Dispute resolution",
    body: (
      <ul>
        <li>Disputes are first resolved through negotiation.</li>
        <li>These Terms are governed by the laws of Brunei Darussalam.</li>
        <li>Legal actions must be filed within 1 year.</li>
      </ul>
    ),
  },
  {
    id: "amendments",
    title: "Changes to these Terms",
    body: (
      <ul>
        <li>NodeBN may update these Terms with 30 days&apos; notice.</li>
        <li>Updates are posted on the platform and emailed to Merchants.</li>
        <li>Continuing to use NodeBN after that means you accept the updated Terms.</li>
      </ul>
    ),
  },
  {
    id: "contact",
    title: "Contact and agreement",
    body: (
      <>
        <p>
          Questions about these Terms? Email us at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
        </p>
        <p>
          By accessing or using NodeBN, you confirm that you have read, understood and agree to be bound by these Terms of Service. These Terms are
          a legally binding agreement between you and NodeBN.
        </p>
      </>
    ),
  },
];

export default function TermsOfService() {
  return (
    <LegalPage
      current="terms"
      title="Terms of Service"
      intro="The rules for selling on NodeBN: what we provide, how payments work, and what we expect from sellers."
      updated="24 December 2026"
      sections={sections}
    />
  );
}
