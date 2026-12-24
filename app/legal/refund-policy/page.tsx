import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Refund Policy",
  description: "How refunds work for orders placed with sellers on NodeBN.",
};

const EMAIL = "nodebrunei@gmail.com";

const sections: LegalSection[] = [
  {
    id: "commitment",
    title: "Our refund commitment",
    body: (
      <>
        <p>
          At NodeBN, we want every customer to be happy with their purchase. This policy aims to be fair, clear and customer-friendly, while also
          protecting the sellers (merchants) who use NodeBN.
        </p>
        <p>
          Customers pay merchants directly by bank transfer or cash upon delivery, so approved refunds are paid by the merchant. We aim to resolve
          refund requests within 5 to 7 business days of approval.
        </p>
      </>
    ),
  },
  {
    id: "eligibility",
    title: "Refund eligibility",
    body: (
      <>
        <h3>How long you have to ask</h3>
        <ul>
          <li><b>Physical products:</b> 7 days from delivery or pickup.</li>
          <li><b>Digital products:</b> 24 hours from delivery or access.</li>
          <li><b>Services:</b> up to 1 hour before the service starts.</li>
        </ul>
        <h3>Reasons a refund can be given</h3>
        <ul>
          <li>The product arrived damaged or faulty.</li>
          <li>The wrong item was delivered.</li>
          <li>The product is significantly different from its description.</li>
          <li>The item was not delivered.</li>
          <li>A service was not performed as agreed.</li>
          <li>A digital product can&apos;t be accessed.</li>
          <li>Change of mind (only if the merchant agrees).</li>
          <li>The merchant cancelled the order.</li>
        </ul>
      </>
    ),
  },
  {
    id: "non-refundable",
    title: "Non-refundable items",
    body: (
      <>
        <p>The following are generally not eligible for a refund:</p>
        <ul>
          <li>items requested after the refund period above;</li>
          <li>used, worn or damaged items (beyond normal inspection);</li>
          <li>perishable goods and food;</li>
          <li>custom-made or personalised items;</li>
          <li>digital downloads or codes after they have been accessed;</li>
          <li>gift cards and vouchers;</li>
          <li>services already performed or started;</li>
          <li>items with security tags or labels removed;</li>
          <li>change of mind without a valid reason;</li>
          <li>items affected by misuse.</li>
        </ul>
      </>
    ),
  },
  {
    id: "process",
    title: "How to ask for a refund",
    body: (
      <>
        <ol>
          <li><b>Contact the merchant</b> on WhatsApp within the refund period, with photos or other evidence.</li>
          <li><b>Merchant review:</b> the merchant checks the request and may ask for more information or to inspect the item.</li>
          <li><b>NodeBN help:</b> if the merchant refuses, you can ask NodeBN to review it within 48 hours.</li>
          <li><b>Refund:</b> approved refunds are paid by the merchant within 5 to 7 business days.</li>
        </ol>
        <h3>Merchants should</h3>
        <ul>
          <li>reply to refund requests within 24 hours;</li>
          <li>give a clear decision with the reason;</li>
          <li>arrange the return if one is needed;</li>
          <li>pay approved refunds promptly.</li>
        </ul>
        <h3>Customers should</h3>
        <ul>
          <li>send clear photos or other evidence of the problem;</li>
          <li>return items in their original condition;</li>
          <li>use the original packaging where possible;</li>
          <li>allow reasonable time for the merchant to inspect the item.</li>
        </ul>
      </>
    ),
  },
  {
    id: "timing",
    title: "Timing and how refunds are paid",
    body: (
      <>
        <ul>
          <li><b>Merchant reply:</b> within 24 hours of the request.</li>
          <li><b>Asking NodeBN to review:</b> within 48 hours of the merchant&apos;s refusal.</li>
          <li><b>Refund paid:</b> within 5 to 7 business days of approval.</li>
        </ul>
        <p>
          The merchant pays the refund by <b>bank transfer to the customer&apos;s account</b>, or <b>in cash</b>, as agreed between them. How long a
          transfer takes to arrive depends on the banks.
        </p>
      </>
    ),
  },
  {
    id: "returns",
    title: "Return delivery costs",
    body: (
      <>
        <h3>The merchant pays when</h3>
        <ul>
          <li>the item is faulty (full refund including return delivery);</li>
          <li>the wrong item was sent;</li>
          <li>the merchant made a mistake;</li>
          <li>items were missing.</li>
        </ul>
        <h3>The customer pays when</h3>
        <ul>
          <li>they changed their mind;</li>
          <li>the size or colour wasn&apos;t right for them;</li>
          <li>they damaged the item.</li>
        </ul>
        <p>
          Who pays for a return depends on the reason and the merchant&apos;s own return policy. NodeBN can help if the customer and merchant
          disagree.
        </p>
      </>
    ),
  },
  {
    id: "special-cases",
    title: "Special cases",
    body: (
      <>
        <p><b>Goodwill refunds:</b> merchants may give refunds beyond this policy at their own choice.</p>
        <p>
          <b>NodeBN problems:</b> if a problem with NodeBN itself affects an order or refund, we will work with the customer and merchant to put it
          right.
        </p>
        <p>
          <b>Events outside anyone&apos;s control:</b> natural disasters, unrest or similar events may delay refunds; customers will be told.
        </p>
        <p>
          <b>Chargebacks:</b> NodeBN does not process card payments, so card chargebacks do not apply. If a bank reverses a transfer, the customer and
          merchant sort it out directly with their banks.
        </p>
        <p>
          <b>Partial refunds:</b> may be given for damaged goods, missing parts or a service that fell short. The merchant decides the amount.
        </p>
      </>
    ),
  },
  {
    id: "support",
    title: "Help and contact",
    body: (
      <>
        <p>
          <b>Customers:</b> contact the merchant first. If it isn&apos;t resolved, email NodeBN at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. We reply
          within 24 hours.
        </p>
        <p>
          <b>Merchants:</b> for help with refunds or a dispute, email <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
        </p>
        <h3>Message you can send the merchant</h3>
        <div className="rounded-xl bg-zinc-50 p-4 text-sm leading-relaxed text-zinc-700 ring-1 ring-zinc-200">
          Hi [Store name], I&apos;d like a refund for my order.
          <br />• Order date: [date]
          <br />• Items: [what you ordered]
          <br />• Reason: [what went wrong] (photos attached)
          <br />Thank you, [your name]
        </div>
        <h3>Important</h3>
        <ul>
          <li>Ask within the refund period.</li>
          <li>Send clear photos or videos for damaged or wrong items.</li>
          <li>Where a return is needed, the refund is paid after the item is returned and checked.</li>
          <li>NodeBN can help in disputed cases.</li>
          <li>The final decision is the merchant&apos;s, in line with this policy and our <Link href="/legal/terms-of-service">Terms of Service</Link>.</li>
        </ul>
      </>
    ),
  },
];

export default function RefundPolicy() {
  return (
    <LegalPage
      current="refunds"
      title="Refund Policy"
      intro="How refunds work when you buy from a seller on NodeBN: what's covered, how to ask, and who pays."
      updated="24 December 2026"
      sections={sections}
    />
  );
}
