// Website plan agreements, public e-sign, Stripe Checkout, and AE commissions.
// Inlined into the Worker after the recovered live source. Access checks run on every query
// because D1 cannot enforce Postgres row-level security.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
const AGR_FROM = 'noreply@notify.sbridgemedia.com';
const AGR_FROM_NAME = 'SouthBridge Media Website';
const AGR_OWNER = 'matt@sbridgemedia.com';
const AGR_COUNTERSIGNERS = [
  { role: 'matt', name: 'Matthew Morrow', title: 'Member', email: 'matt@sbridgemedia.com' },
  { role: 'adam', name: 'Adam Vanderloop', title: 'Member', email: 'adam@sbridgemedia.com' },
];
const AGR_STATUSES = ['sent', 'viewed', 'signed', 'paid', 'active', 'past_due', 'void'];
const AGR_STATUS_LABEL = { sent: 'Sent', viewed: 'Viewed', signed: 'Signed', paid: 'Paid', active: 'Active', past_due: 'Past due', void: 'Void' };
const AGR_PLANS = {
  base: {
    key: 'base',
    name: 'Base Plan',
    setup_cents: 39900,
    monthly_cents: 9900,
    commission_cents: 30000,
    includes: 'A custom website and hosting, 1 business email account, Google Business Profile setup, and a lite dashboard for change requests.',
    lookup_setup: 'sbm_base_setup',
    lookup_monthly: 'sbm_base_monthly',
  },
  full: {
    key: 'full',
    name: 'Full Business Suite',
    setup_cents: 79900,
    monthly_cents: 29900,
    commission_cents: 60000,
    includes: 'Everything in the Base Plan, up to 5 business email accounts at $15 per month for each extra seat, a full backend admin screen with data and analytics, and Google Business Profile setup plus ongoing management.',
    lookup_setup: 'sbm_full_setup',
    lookup_monthly: 'sbm_full_monthly',
  },
  premier: {
    key: 'premier',
    name: 'Premier Suite',
    setup_cents: 199900,
    monthly_cents: 49900,
    commission_cents: 100000,
    includes: 'Everything in the Full Business Suite, up to 15 website pages, up to 10 included business email accounts, a professional photo shoot at the business at launch, up to 10 website modifications per month handled first, an online booking button connected to the owner\'s booking tool, a brand kit with logo refresh, colors, and matching social media and Google cover images, continued SEO (Search Engine Optimization), and a quarterly business strategy and growth call.',
    lookup_setup: 'sbm_premier_setup',
    lookup_monthly: 'sbm_premier_monthly',
  },
};
const AGR_CONSENT = 'I agree to do business electronically with SouthBridge Media. I consent under the federal ESIGN Act and the Florida Uniform Electronic Transactions Act (UETA) to receive this agreement and related records electronically, and I understand that typing my full legal name is my electronic signature.';
const AGR_TEMPLATE_TITLE = 'Website Services Agreement';
const AGR_TEMPLATE_BODY = `Website Services Agreement

Date: {{date}}

This Website Services Agreement is between SouthBridge Media LLC, a Florida limited liability company, 2040 Lakewood Club Dr S, Unit D, St. Petersburg, FL 33712 ("SouthBridge Media LLC"), and {{customer_name}} of {{business_name}} ("Client").

1. Parties
SouthBridge Media LLC will provide the website services in this agreement. Client is the person or business named above.

2. Plan selected
Client selects the {{plan_name}}.
Setup fee: {{setup_price}}, due at signing.
Monthly fee: {{monthly_price}}, billed in advance.

Base Plan: $399 setup and $99 per month. The Base Plan includes website design, build, hosting, and maintenance, 1 business email account, Google Business Profile setup, and a lite dashboard for change requests.

Full Business Suite: $799 setup and $299 per month. The Full Business Suite includes everything in the Base Plan, up to 5 business email accounts, a full backend admin screen with data and analytics, and Google Business Profile setup plus ongoing management. Each email seat above 5 is $15 per month.

Premier Suite: $1,999 setup and $499 per month. The Premier Suite includes everything in the Full Business Suite, up to 15 website pages, up to 10 included business email accounts, a professional photo shoot at the business at launch, up to 10 website modifications per month handled first, an online booking button connected to the owner's booking tool, a brand kit with logo refresh, colors, and matching social media and Google cover images, continued SEO (Search Engine Optimization), and a quarterly business strategy and growth call.

The plan filled in from the admin form for this agreement is {{plan_name}}. Included services for that plan: {{includes}}

3. Scope
SouthBridge Media LLC will design, build, host, and maintain the website for the selected plan. For the Full Business Suite, SouthBridge Media LLC will also provide business email for up to 5 accounts, plus any extra seats Client orders. For the Premier Suite, SouthBridge Media LLC will also provide business email for up to 10 accounts and the other Premier Suite services in this agreement.

4. Client responsibilities
Client will provide content, logos, and other materials needed for the site. Client will review and approve work in a reasonable time. Client will give accurate business, billing, and contact information and will keep that information current.

5. Billing
The setup fee is due at signing. The monthly fee is billed in advance. The monthly plan renews automatically from month to month until it is cancelled under this agreement. If a payment link is not ready at signing, SouthBridge Media LLC will send the payment link afterward.

6. All sales final
All sales are final. Fees are not refundable, including setup fees and monthly fees already paid.

7. Late or failed payment
If a payment is late or fails, SouthBridge Media LLC may suspend the website, hosting, email, or related services after notice to Client. Service may stay suspended until the account is current.

8. Cancellation
Client may cancel the monthly plan with 30 days written notice. Cancellation does not refund fees already paid for the current or earlier periods. The setup work and setup fee remain final.

9. Ownership
Client owns Client content and Client domain names. SouthBridge Media LLC keeps its templates, tools, code libraries, and methods. After Client has paid in full for the setup fee and any amounts then due, SouthBridge Media LLC grants Client a license to use the delivered website for Client business. Hosting and monthly services continue only while the monthly plan is active and paid.

10. Client intellectual property
Client warrants that Client has the rights to all content, trademarks, photos, and other materials Client supplies, and that those materials do not violate the rights of any other person.

11. Confidentiality
Each party will keep the other party's non-public business information confidential and will use it only to perform this agreement, unless disclosure is required by law.

12. Limitation of liability
SouthBridge Media LLC is not liable for indirect, incidental, special, or consequential damages. SouthBridge Media LLC total liability under this agreement is limited to the fees Client paid to SouthBridge Media LLC in the 3 months before the claim.

13. No warranty of uptime or results
SouthBridge Media LLC will use reasonable efforts to provide the services. SouthBridge Media LLC does not warrant uninterrupted uptime, a particular search ranking, a particular sales result, or any other specific business outcome.

14. Indemnity
Client will indemnify and hold harmless SouthBridge Media LLC from claims, losses, and costs arising from Client content, Client products or services, or Client breach of this agreement.

15. Florida law and venue
This agreement is governed by Florida law. Venue for any dispute is Pinellas County, Florida.

16. Entire agreement
This agreement is the entire agreement between the parties for the selected website plan. It replaces prior discussions about that plan. Changes must be in writing and agreed by both parties.

17. Electronic signatures
Electronic signatures are valid under the federal ESIGN Act and the Florida Uniform Electronic Transactions Act. Typing a full legal name, with consent to do business electronically, is an electronic signature. The signed copy and its SHA-256 hash are kept with the deal record.

Client: {{customer_name}}
Business: {{business_name}}
Plan: {{plan_name}}
Setup: {{setup_price}}
Monthly: {{monthly_price}}
Date: {{date}}

SouthBridge Media LLC, Authorized Representative
`;
const AGR_VENDOR_TITLE = 'Vendor Creator Agreement';
const AGR_VENDOR_BODY = `SouthBridge Media
VENDOR CREATOR AGREEMENT
Non-Exclusive Representation

This Vendor Creator Agreement (this "Agreement") is entered into as of the date it is last signed below (the "Effective Date") by and between SouthBridge Media, LLC, a Florida limited liability company ("SouthBridge"), and {{creator_name}} ("Creator"), who publishes content under the brand {{brand}} ({{handle}}). If Creator signs through a company, "Creator" includes both the company and the individual creator, who signs below and is personally bound by this Agreement. The Parties agree as follows:

1. DEFINITIONS
1.1 Brand Deal. "Brand Deal" means any agreement under which a brand or business pays or provides value to Creator for social media or digital content, including sponsored posts and videos, ambassadorships, endorsements, affiliate or discount-code programs, and licenses of Creator's content or likeness for advertising.
1.2 SouthBridge Deal. "SouthBridge Deal" means a Brand Deal, including any renewal or extension, with a brand that SouthBridge introduces to Creator, pitches for Creator, or negotiates with for Creator during the Term (a "SouthBridge Brand"). SouthBridge will tell Creator in writing, which may be by email or text, which brands it is pitching. If Creator was already in discussions with one of them, Creator may say so in writing within three (3) business days, and that brand is not a SouthBridge Brand.
1.3 Gross Compensation. "Gross Compensation" means all cash paid or payable under a Brand Deal, before any deduction other than sales or value-added taxes, plus the fair market value of any non-cash value Creator accepts in place of cash, other than products provided only for use in the content.

2. NON-EXCLUSIVE REPRESENTATION
2.1 Appointment and Services. Creator appoints SouthBridge as a non-exclusive representative for Brand Deals, and SouthBridge shall use reasonable efforts to pitch Creator to brands, negotiate SouthBridge Deals, coordinate deliverables, and collect payments. Creator remains free to book its own Brand Deals and to work with other managers or agencies, and SouthBridge earns nothing on Brand Deals that are not SouthBridge Deals. SouthBridge does not guarantee any income or number of deals, and its services are limited to social media and digital brand partnerships, not television, film, radio, music, theater, live performance, or modeling.
2.2 Creator's Approval. Creator has final approval over every brand, deal, and piece of content. SouthBridge shall not accept any offer, sign any agreement, or otherwise commit Creator without Creator's approval, and shall give Creator a copy of every signed SouthBridge Deal.

3. COMMISSION AND PAYMENTS
3.1 Commission. SouthBridge shall receive thirty percent (30%) of the Gross Compensation from every SouthBridge Deal, whenever paid. After this Agreement ends, SouthBridge shall also receive its commission on any Brand Deal with a SouthBridge Brand entered into within six (6) months, and any renewal of a SouthBridge Deal entered into within twelve (12) months, after the Term ends.
3.2 Payments. Unless the Parties agree otherwise in writing, each brand shall pay all compensation under a SouthBridge Deal to SouthBridge, which shall hold Creator's share in an account separate from its operating funds and pay it to Creator, less SouthBridge's commission and any approved expenses, within thirty (30) days after the payment clears, with a statement. Bank and transfer fees for sending funds to Creator are deducted from Creator's share at cost. If a brand pays Creator

Page 1 of 3
Creator initials: {{initial_1}}
SouthBridge initials: Matt {{matt_initial_1}} Adam {{adam_initial_1}}

directly, Creator shall pay SouthBridge's commission within ten (10) business days after receiving the payment.
3.3 Expenses and Taxes. Third-party costs for a specific deal, such as production, travel, or shipping, may be deducted from its proceeds only with Creator's advance written approval. Each Party is responsible for its own taxes, and Creator shall provide a completed IRS Form W-9 or W-8, as applicable.

4. TERM
4.1 This Agreement begins on the Effective Date and continues until either Party ends it on thirty (30) days' written notice, which may be given by email or text (the "Term"). Ending this Agreement does not affect commissions under Section 3, payment obligations, or any deal already signed, which shall be completed as agreed.

5. CREATOR'S RESPONSIBILITIES
5.1 Performance. Creator shall perform each SouthBridge Deal Creator approves, deliver content on time, comply with the brand's reasonable requirements, including any exclusivity or content restrictions SouthBridge summarizes for Creator before approval, and clearly disclose paid content as advertising as required by law and platform rules. Creator is responsible for any permit required to publish paid content where Creator lives or posts.
5.2 No Circumvention. During the Term and for six (6) months after it ends, Creator shall not negotiate or enter into a Brand Deal with a SouthBridge Brand in a way that avoids SouthBridge or its commission.
5.3 Sole Responsibility. Creator is solely responsible for Creator's content, statements, and conduct. SouthBridge is not a party to any Brand Deal, acts only as Creator's agent when it negotiates or collects payment, and need not return any commission already paid if a brand cancels, withholds payment, or seeks a refund because of Creator's breach or conduct.
5.4 Representations. Creator represents that Creator is at least eighteen (18) years old and is not bound by any exclusive representation agreement or other agreement that conflicts with this Agreement.

6. OWNERSHIP, CONFIDENTIALITY, AND RELATIONSHIP
6.1 Creator's Property. Creator owns Creator's accounts, content, name, and likeness. During the Term, Creator grants SouthBridge a non-exclusive, royalty-free license to use Creator's name, approved images, account statistics, and published content to promote Creator to brands and to identify Creator as a SouthBridge client.
6.2 Confidentiality. Each Party shall keep confidential the terms of each Brand Deal and the other Party's rates and non-public business information, except as required by law or to obtain professional advice in confidence.
6.3 Relationship; No Legal Advice. The Parties are independent contractors. SouthBridge does not provide legal or tax advice. Creator acknowledges that a SouthBridge member is a Florida attorney acting only in a business capacity, not as Creator's attorney; that no attorney-client relationship exists; and that Creator has been advised to obtain its own legal and tax advice.

7. LIABILITY AND GENERAL TERMS
7.1 Liability. Except for amounts owed under Section 3, (a) neither Party is liable for indirect or consequential damages or lost profits, and (b) SouthBridge's total liability shall not exceed the commissions it received from Creator in the prior twelve (12) months. Each Party shall defend and

Page 2 of 3
Creator initials: {{initial_2}}
SouthBridge initials: Matt {{matt_initial_2}} Adam {{adam_initial_2}}

indemnify the other against third-party claims arising from its breach and, in Creator's case, from Creator's content, conduct, or performance of any Brand Deal, including reasonable attorneys' fees.
7.2 General. Florida law governs this Agreement, and any action shall be brought in the state courts in Pinellas County, Florida, where the prevailing Party may recover its reasonable attorneys' fees. Notices may be given by email, text, or messaging app to the contact details below. Only SouthBridge may assign this Agreement, and only to a successor to its business. The English version controls. This is the entire agreement on its subject, may be amended only in a signed writing, and is enforced to the maximum extent permitted. Sections 3, 5.2, 5.3, 6, and 7 survive the end of the Term. It may be signed electronically and in counterparts.

Signed as of the Effective Date.

SOUTHBRIDGE MEDIA, LLC
By: {{matt_by}} Date: {{matt_date}}
Name: Matthew Morrow, Member
By: {{adam_by}} Date: {{adam_date}}
Name: Adam Vanderloop, Member

CREATOR
Signature: {{creator_by}} Date: {{creator_date}}
Name: {{creator_name}}
Company / Social Media Brand: {{brand}} ({{handle}})
Email: {{email}}
Phone: {{phone}}

Page 3 of 3
Creator initials: {{initial_3}}
SouthBridge initials: Matt {{matt_initial_3}} Adam {{adam_initial_3}}
`;

const AGR_CSS = `
.agr-focus a:focus-visible,.agr-focus button:focus-visible,.agr-focus input:focus-visible,.agr-focus select:focus-visible,.agr-focus textarea:focus-visible,.agr-focus canvas:focus-visible,.agr-focus summary:focus-visible{outline:3px solid #0d0d0c;outline-offset:2px}
.agr-lead{max-width:46rem;color:var(--muted);margin:0 0 20px}
.agr-table{width:100%;border-collapse:collapse;background:#fff}
.agr-table th,.agr-table td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.agr-table th{font:500 11px/1.4 var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.agr-actions{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}
.agr-actions a,.agr-actions button,.agr-btn{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:10px 16px;border-radius:999px;border:1px solid #143028;background:#F0D24A;color:#143028;text-decoration:none;font:600 12px/1 var(--sans);letter-spacing:.08em;text-transform:uppercase;cursor:pointer}
.agr-actions a:hover,.agr-actions button:hover,.agr-btn:hover{background:#D4B63A;color:#143028;border-color:#143028}
.agr-actions a.sec,.agr-btn.sec{background:#fff;color:#143028;border:1px solid #143028}
.agr-actions a.sec:hover,.agr-btn.sec:hover{background:#e7ece9;color:#143028}
.agr-btn:disabled,.agr-btn.sec:disabled{background:#e6e8ea;color:#3f3c38;border-color:#8a8680;cursor:not-allowed}
.agr-btn.danger,.agr-reject{background:#a32020;color:#fff;border-color:#a32020}
.agr-btn.danger:hover,.agr-reject:hover{background:#7e1818;color:#fff;border-color:#7e1818}
.agr-focus .agr-btn:focus-visible,.agr-focus .agr-actions a:focus-visible{outline:3px solid #143028;outline-offset:2px}
.agr-sign{--header-cta-bg:#F0D24A;--header-cta-ink:#143028;--header-cta-hover:#D4B63A;--header-cta-hover-border:#C9AB30}
.agr-sign .header-cta,.agr-sign #agr-next,.agr-sign #agr-adopt-btn{background:var(--header-cta-bg);color:var(--header-cta-ink);border-color:var(--header-cta-bg);border-radius:999px}
.agr-sign .header-cta:hover,.agr-sign #agr-next:hover,.agr-sign #agr-adopt-btn:hover{background:var(--header-cta-hover);color:var(--header-cta-ink);border-color:var(--header-cta-hover-border)}
.agr-focus .agr-sign .header-cta:focus-visible,.agr-focus .agr-sign #agr-next:focus-visible,.agr-focus .agr-sign #agr-adopt-btn:focus-visible{outline:2px solid var(--header-cta-ink);outline-offset:3px}
.agr-sign .header-cta:disabled,.agr-sign #agr-next:disabled,.agr-sign #agr-adopt-btn:disabled,.agr-sign #agr-finish:disabled{opacity:1;background:#e6e8ea;color:#3f3c38;border-color:#8a8680;cursor:not-allowed}
.agr-sign #agr-count.ready{color:#176b3a;font-weight:600}
.agr-sign #agr-finish.ready{background:#176b3a;color:#fff;border-color:#176b3a;opacity:1}
.agr-sign #agr-finish.signing:disabled{opacity:1;background:#176b3a;color:#fff;border-color:#176b3a;cursor:wait}
.agr-signing{margin-top:10px}
.agr-signing[hidden]{display:none}
.agr-signing-bar{height:10px;border-radius:999px;background:#d5ddd8;border:1px solid #8aa094;overflow:hidden}
.agr-signing-bar::before{content:"";display:block;height:100%;width:42%;border-radius:999px;background:#176b3a;animation:agr-signing-slide 1.1s linear infinite}
.agr-signing p{margin:8px 0 0;color:var(--ink);font:400 14px/1.4 var(--sans)}
@keyframes agr-signing-slide{from{transform:translateX(-10%)}to{transform:translateX(250%)}}
.agr-form{display:grid;grid-template-columns:1fr 1fr;gap:14px 20px;max-width:1080px}
.agr-form .wide{grid-column:1/-1}
.agr-fields{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px;grid-column:1/-1}
.agr-fields[hidden]{display:none}
.agr-fields .wide{grid-column:1/-1}
.agr-form input,.agr-form textarea,.agr-form select,.agr-sign input,.agr-sign textarea,.agr-field-tools input,.agr-field-tools select,.agr-field-props input,.agr-field-props select{width:100%;font:inherit;font-size:16px;padding:12px 14px;border:2px solid #8a8680;border-radius:8px;background:#fff;color:#0d0d0c}
.agr-form label span,.agr-sign label span,.agr-field-tools label,.agr-field-props label{color:#0d0d0c;font-weight:600}
.agr-sales h2,.agr-form h2,.agr-sign h2,.agr-note h2{color:#0d0d0c;font-weight:650}
.agr-note{margin:16px 0;padding:12px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.agr-tl{list-style:none;margin:0;padding:0}
.agr-tl li{padding:10px 0;border-top:1px solid var(--line)}
.agr-tl time{display:block;color:var(--muted);font-size:13px}
.agr-doc{white-space:pre-wrap;background:#fff;border:1px solid var(--line);padding:18px;margin:0 0 18px}
.agr-guide{position:sticky;top:0;z-index:3;background:#fff;border:1px solid var(--line);padding:12px;margin:0 0 16px}
.agr-guide .agr-form{max-width:none}
.agr-guide-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
.agr-tag{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin:2px 4px;padding:6px 10px;border:1px solid #0d0d0c;background:#ffe566;color:#0d0d0c;font:600 14px/1.2 var(--sans);cursor:pointer;vertical-align:middle}
.agr-tag.done{background:#fff;font:600 22px/1.1 "Segoe Script","Snell Roundhand","Brush Script MT",cursive}
.agr-tag.wait{background:#eceae4;color:#5c5852;border-color:#b3aea5;cursor:default}
.agr-tag img,.agr-ink{max-height:42px;max-width:180px;display:inline-block;vertical-align:middle}
.agr-adopt{border:1px solid var(--line);padding:12px;margin:0 0 16px;background:#fff}
.agr-adopt h2{font:500 20px/1.25 var(--sans);margin:0 0 10px}
.agr-preview{min-height:64px;border:1px solid var(--line);padding:8px 12px;margin:0 0 10px;font:600 32px/1.2 "Segoe Script","Snell Roundhand","Brush Script MT",cursive}
.agr-preview img{max-height:56px;max-width:100%}
.agr-init-pad{height:120px}
.agr-focus .agr-tag:focus-visible{outline:3px solid #0d0d0c;outline-offset:2px}
@media (max-width:720px){.agr-guide{position:sticky;top:0}.agr-tag{width:100%;margin:8px 0}}
.agr-sign{max-width:760px;margin:0 auto;padding:28px var(--gut) 64px}
.agr-sign h1{margin-bottom:12px}
.agr-pad{width:100%;height:160px;border:1px solid var(--stone);background:#fff;touch-action:none;display:block}
.agr-pad[hidden],.agr-draw-actions[hidden]{display:none}
.agr-check{display:flex;gap:10px;align-items:flex-start;text-transform:none;letter-spacing:0}
.agr-check input{width:auto;margin-top:4px}
.agr-check span{text-transform:none;letter-spacing:0;font:400 15px/1.5 var(--sans);color:var(--ink)}
body:has(.agr-recip-head){background:#F5F5F5}
.agr-sr{position:absolute;left:-999px}
.agr-recip-head{position:sticky;top:0;z-index:6;display:flex;gap:12px;align-items:center;background:#fff;border-bottom:1px solid #e6e6e6;padding:10px 16px}
.agr-recip-logo{display:block;font:600 11px/1 var(--sans);letter-spacing:.12em;text-transform:uppercase}
.agr-recip-title{min-width:0;flex:1}
.agr-recip-title strong{display:block;font:600 15px/1.3 var(--sans)}
.agr-recip-title span{color:#5c5852;font:400 12px/1.3 var(--sans)}
.agr-burger,.agr-side-close{min-width:42px;min-height:42px;border:1px solid #ddd;background:#fff;border-radius:8px;cursor:pointer}
.agr-avatars{display:flex;align-items:center}
.agr-avatar{position:relative;width:34px;height:34px;margin-left:-8px;border-radius:999px;background:#143028;color:#fff;display:inline-flex;align-items:center;justify-content:center;font:600 11px/1 var(--sans);border:2px solid #fff}
.agr-avatar-card{display:none;position:absolute;right:0;top:40px;width:220px;background:#fff;color:#0d0d0c;border:1px solid #ddd;border-radius:10px;padding:10px;box-shadow:0 8px 24px rgba(0,0,0,.12);z-index:8;font:400 12px/1.4 var(--sans)}
.agr-avatar-card strong,.agr-avatar-card span{display:block}
.agr-avatar:hover .agr-avatar-card,.agr-avatar:focus .agr-avatar-card,.agr-avatar:focus-within .agr-avatar-card{display:block}
.agr-more{position:relative}
.agr-more summary{cursor:pointer;list-style:none;border:1px solid #ddd;border-radius:999px;padding:8px 12px;background:#fff;font:500 12px/1 var(--sans)}
.agr-more-menu{position:absolute;right:0;top:40px;background:#fff;border:1px solid #ddd;border-radius:10px;padding:8px;display:grid;gap:6px;min-width:140px;z-index:8}
.agr-more-menu a,.agr-more-menu button,.agr-more-menu span{font:500 13px/1.2 var(--sans);background:none;border:0;text-align:left;padding:6px;color:#0d0d0c}
.agr-final-bar{display:flex;gap:12px;align-items:center;justify-content:center;background:#fff;border-bottom:1px solid #e6e6e6;padding:10px 16px}
.agr-final-bar p{margin:0;font:400 13px/1.4 var(--sans);color:#3d4a40}
.agr-final-dl{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:8px 14px;border-radius:999px;border:1px solid #8a8680;background:#e6e8ea;color:#3f3c38;font:600 12px/1 var(--sans);text-decoration:none}
.agr-final-dl.on{background:#176b3a;color:#fff;border-color:#176b3a}
.agr-final-dl:disabled{opacity:1;cursor:not-allowed;background:#e6e8ea;color:#3f3c38}
.agr-sign.agr-recip{max-width:none;padding:16px 16px 96px;background:transparent}
.agr-side{position:fixed;left:0;top:0;bottom:0;width:220px;background:#fff;border-right:1px solid #e6e6e6;padding:16px;overflow:auto;z-index:7}
.agr-side[hidden]{display:none}
.agr-side-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
.agr-thumb{display:block;width:100%;border:0;border-right:4px solid transparent;background:#fff;padding:8px;margin:0 0 8px;cursor:pointer;text-align:left}
.agr-thumb.on{background:#ececec;border-right-color:#176b3a}
.agr-thumb img{display:block;width:100%;height:auto;background:#fff}
.agr-page-block{max-width:816px;margin:0 auto 22px}
.agr-page-label{margin:0 0 6px;color:#5c5852;font:500 12px/1.3 var(--sans)}
.agr-pdf-page{position:relative;margin:0;background:#fff;border:1px solid #e4e4e4;width:100%}
.agr-pdf-page>img,.agr-pdf-page>canvas{display:block;width:100%;height:auto}
.agr-pdf-page>canvas[hidden]{display:none}
.agr-pdf-tags{position:absolute;inset:0}
.agr-doc-tag,.agr-doc-field{position:absolute;margin:0;min-height:0;padding:0 2px;box-sizing:border-box;overflow:hidden}
.agr-doc-ink,.agr-doc-date,.agr-doc-text{overflow:visible}
.agr-doc-tag{display:flex;align-items:center;justify-content:center;background:#F0D24A;color:#143028;border:2px solid #143028;font:600 11px/1.1 var(--sans);cursor:pointer;overflow:visible}
.agr-doc-tag[data-role="matt"]{background:#d6e4ff;border-color:#1d4fbf;color:#10244f}
.agr-doc-tag[data-role="adam"]{background:#eadcff;border-color:#6b3fbf;color:#2d1658}
.agr-doc-tag.current{outline:3px solid #143028;outline-offset:2px;z-index:2}
.agr-doc-tag.current::after{content:"";position:absolute;left:-14px;top:50%;margin-top:-7px;border-top:7px solid transparent;border-bottom:7px solid transparent;border-right:10px solid #F0D24A;filter:drop-shadow(-1px 0 0 #143028)}
.agr-doc-tag.done{background:#e5f4ea;border-color:#176b3a;color:#143028}
.agr-doc-tag.done img,.agr-doc-ink img{width:100%;height:100%;object-fit:contain;object-position:left bottom}
.agr-doc-wait{background:#ececec;border:1px dashed #6d6a64;color:#3f3c38}
.agr-doc-text,.agr-doc-date{display:flex;align-items:center;gap:4px;background:transparent;color:#0d0d0c;font:500 12px/1.1 var(--sans);white-space:nowrap;overflow:visible}
.agr-doc-text.cover{background:#fff;box-shadow:0 0 0 3px #fff}
.agr-doc-date{padding:0 4px;border:1.5px solid #143028;background:#F0D24A;color:#143028;font:650 10px/1.1 var(--sans)}
.agr-doc-date[data-role="matt"]{background:#d6e4ff;border-color:#1d4fbf;color:#10244f}
.agr-doc-date[data-role="adam"]{background:#eadcff;border-color:#6b3fbf;color:#2d1658}
.agr-avatar span[aria-hidden="true"]{color:#fff;font:600 11px/1 var(--sans)}
.agr-final-bar p{font-size:14px}
.agr-sign.agr-recip{padding-bottom:120px}
.agr-cal{width:10px;height:10px;border:1px solid #143028;border-radius:2px;display:inline-block;flex:none}
.agr-doc-tag.done{background:transparent}
@media (max-width:720px){
  .agr-final-bar{position:fixed;left:0;right:0;bottom:0;z-index:6;border-top:1px solid #e6e6e6;border-bottom:0;padding:12px 16px}
  .agr-sign.agr-recip{padding-bottom:140px}
  .agr-recip-head{flex-wrap:wrap}
  .agr-page-block{max-width:none}
}
.agr-field-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin:0 0 12px}
.agr-field-box{position:absolute;border:2px solid #143028;background:#F0D24A;color:#143028;font:600 11px/1.2 var(--sans);cursor:move;overflow:hidden}
.agr-field-box[data-role="matt"]{background:#d6e4ff;border-color:#1d4fbf;color:#10244f}
.agr-field-box[data-role="adam"]{background:#eadcff;border-color:#6b3fbf;color:#2d1658}
.agr-field-box[data-role="sender"]{background:#e7ece9;border-color:#3f3c38;color:#0d0d0c}
.agr-field-box.selected{outline:3px solid #0d0d0c;outline-offset:2px}
.agr-drag{cursor:grab;margin-right:4px}
.agr-resize{position:absolute;right:0;bottom:0;width:10px;height:10px;background:#fff;border:1px solid #0d0d0c;cursor:nwse-resize}
.agr-field-props{border:1px solid var(--line);background:#fff;padding:12px;margin:0 0 12px;display:grid;gap:8px;max-width:420px}
.agr-field-props[hidden]{display:none}
.agr-stepper{display:flex;gap:8px;flex-wrap:wrap;list-style:none;padding:0;margin:0}
.agr-stepper li{display:flex;align-items:center;gap:8px;padding:8px 12px;border:2px solid #8a8680;background:#fff;color:#143028;font:650 14px/1.2 var(--sans)}
.agr-stepper li span{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border:2px solid #8a8680;border-radius:999px;background:#fff;color:#143028;font:700 12px/1 var(--sans)}
.agr-stepper li.done{background:#176b3a;border-color:#176b3a;color:#fff}
.agr-stepper li.done span{background:#fff;border-color:#fff;color:#176b3a}
.agr-stepper li.current{background:#F0D24A;border-color:#143028;color:#143028}
.agr-stepper li.current span{background:#143028;border-color:#143028;color:#fff}
.agr-var{display:inline-block;margin-left:8px;padding:1px 7px;background:#fff;color:#143028;font:700 13px/1.3 var(--sans)}
.agr-block>h2 .agr-var{background:#fff;color:#143028}
.agr-approve{background:#176b3a;color:#fff;border-color:#176b3a}
.agr-approve:hover{background:#11552e;color:#fff}
.agr-reject{background:#a32020;color:#fff;border-color:#a32020}
.agr-field-box:focus-visible{outline:3px solid #0d0d0c;outline-offset:2px}
.agr-skip{position:absolute;left:-999px}
.agr-skip:focus{left:12px;top:12px;background:#fff;padding:8px;z-index:5}
.agr-focus .top a:focus-visible,.agr-focus .top button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.agr-rep h2{font:500 20px/1.25 var(--sans);letter-spacing:-.02em;margin:32px 0 12px}
.agr-rep .agr-btn{border-radius:6px}
.agr-rep-body .top nav a,.agr-rep-body .top a.l,.agr-rep-body .top button.l{border-radius:6px}
.agr-totals td{font:500 28px/1.15 var(--sans);letter-spacing:-.03em}
.agr-rep .agr-form{margin:0 0 8px}
.agr-copy{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0 16px}
.agr-copy input{flex:1;min-width:16rem}
.agr-linkrow{padding:12px 0;border-top:1px solid var(--line)}
.agr-linkrow p{margin:0 0 6px}

.agr-sales>h1{margin-bottom:20px}
.agr-sales-tabs{display:flex;gap:4px 24px;flex-wrap:wrap;border-bottom:1px solid var(--line);margin:0 0 24px}
.agr-sales-tabs a{display:inline-flex;align-items:center;min-height:44px;padding:10px 2px;margin-bottom:-1px;border-bottom:2px solid transparent;color:var(--muted);text-decoration:none;font:500 14px/1.3 var(--sans)}
.agr-sales-tabs a:hover{color:var(--ink)}
.agr-sales-tabs a[aria-selected="true"]{color:var(--ink);border-bottom-color:var(--ink);font-weight:600}
.agr-focus .agr-sales-tabs a:focus-visible,.agr-sales-panel:focus-visible,.agr-rate-scroll:focus-visible{outline:3px solid #0d0d0c;outline-offset:2px}
.agr-sales-panel[hidden]{display:none!important}
.agr-sales h2{font:500 20px/1.25 var(--sans);letter-spacing:-.02em;margin:32px 0 12px}
.agr-sales-panel>h2:first-child,.agr-rate-section:first-child>h2,.agr-sales-panel>.msg+h2{margin-top:0}
.agr-rate-section+.agr-rate-section{margin-top:40px}
.agr-rate-scroll{overflow-x:auto;max-width:100%}
.agr-rate-table{display:table;min-width:620px}
.agr-rate-table th[scope=row]{font:600 15px/1.5 var(--sans);letter-spacing:0;text-transform:none;color:var(--ink)}
.agr-rate-table strong{font-weight:500}
.agr-plan-intro{max-width:52rem;margin:0 0 18px;color:var(--ink);font:400 16px/1.5 var(--sans)}
.agr-plan-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:0 0 8px}
.agr-plan-card{background:#111110;color:#f7f5f1;border-radius:16px;padding:22px 20px 18px;min-width:0}
.agr-plan-card h3{font:600 22px/1.25 var(--sans);margin:0 0 12px;color:#fff}
.agr-plan-price{margin:0 0 6px;color:#f7f5f1;font:400 15px/1.3 var(--sans)}
.agr-plan-amount{color:#f0c14b;font:600 28px/1.1 var(--sans);letter-spacing:-.03em}
.agr-plan-commission{margin:0 0 14px;color:#f7f5f1;font:400 14px/1.45 var(--sans)}
.agr-plan-commission strong{color:#f0c14b;font-weight:600}
.agr-plan-card ul{margin:0;padding:14px 0 0 18px;border-top:1px solid rgba(247,245,241,.18)}
.agr-plan-card li{margin:0 0 8px;color:#f7f5f1;font:400 14px/1.45 var(--sans)}
.agr-plan-card li::marker{color:#f0c14b}
@media(max-width:720px){.agr-plan-cards{grid-template-columns:1fr;gap:14px}.agr-sales-tabs{gap:0 18px}.agr-plan-amount{font-size:26px}}

@media(max-width:720px){
.agr-rate-table{display:block;min-width:0}
.agr-rate-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
.agr-rate-table tbody{display:block}
.agr-rate-table tbody tr{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;padding:12px;border-bottom:1px solid var(--line)}
.agr-rate-table tbody th,.agr-rate-table tbody td{display:block;border:0;padding:0}
.agr-rate-table td:first-of-type{text-align:right}
.agr-rate-table td[data-label]{margin-top:6px}
.agr-rate-table td[data-label]:before{content:attr(data-label);display:block;color:var(--muted);font:400 12px/1.4 var(--sans)}
.agr-rate-table td[data-label]+td{text-align:right}
}

@media (max-width:720px){.agr-form{grid-template-columns:1fr}.agr-table{display:block;overflow-x:auto}.agr-deals,.agr-deals tbody,.agr-deals tr,.agr-deals td{display:block;width:100%}.agr-deals thead{display:none}.agr-deals tr{padding:12px 0;border-bottom:1px solid var(--line)}.agr-deals td{border:0;padding:3px 0}.agr-deals td:before{content:attr(data-label);display:block;font:600 12px/1.4 var(--sans);color:#0d0d0c}.agr-totals{display:table;overflow:visible}.agr-totals td{font-size:22px}.agr-rep .agr-deals,.agr-rep .agr-deals tbody,.agr-rep .agr-deals tr,.agr-rep .agr-deals td{display:block;width:100%}.agr-rep .agr-deals thead{display:none}.agr-rep .agr-deals tr{padding:12px 0;border-bottom:1px solid var(--line)}.agr-rep .agr-deals td{border:0;padding:3px 0}.agr-rep .agr-deals td:before{content:attr(data-label);display:block;font:500 11px/1.4 var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}}

body:has(.agr-admin){background:#f3f4f6}
.agr-admin{color:#14201c}
.agr-admin h1{color:#143028;font-weight:700}
.agr-admin .agr-lead,.agr-admin p{color:#24302c}
.agr-admin .agr-plan-card p,.agr-admin .agr-plan-price,.agr-admin .agr-plan-commission{color:#f7f5f1}
.agr-admin label span,.agr-admin .agr-field-tools label,.agr-admin .agr-field-props label{display:block;margin:0 0 6px;color:#143028;font:650 15px/1.35 var(--sans);letter-spacing:0;text-transform:none}
.agr-admin .agr-form{max-width:1080px}
.agr-admin input:not([type=checkbox]):not([type=hidden]):not([type=file]):not([type=submit]):not([type=button]),.agr-admin textarea,.agr-admin select,.agr-admin .agr-form input:not([type=checkbox]):not([type=hidden]):not([type=file]),.agr-admin .agr-form textarea,.agr-admin .agr-form select,.agr-admin .agr-field-tools input:not([type=checkbox]),.agr-admin .agr-field-tools select,.agr-admin .agr-field-props input:not([type=checkbox]),.agr-admin .agr-field-props select{background:#fff;border:2px solid #8a8680;color:#14201c}
.agr-admin input:focus-visible,.agr-admin textarea:focus-visible,.agr-admin select:focus-visible{outline:3px solid #143028;outline-offset:2px}
.agr-send-btn{min-height:52px;padding:14px 28px;font-size:16px;letter-spacing:.04em}
.agr-admin .agr-form input.agr-missing:not([type=checkbox]):not([type=hidden]):not([type=file]),.agr-admin .agr-form select.agr-missing,.agr-admin .agr-form textarea.agr-missing,.agr-admin input.agr-missing,.agr-admin select.agr-missing,.agr-admin textarea.agr-missing{background:#fff4b8;border-color:#8a6d00}
.agr-admin .agr-form input.agr-filled:not([type=checkbox]):not([type=hidden]):not([type=file]),.agr-admin .agr-form select.agr-filled,.agr-admin .agr-form textarea.agr-filled,.agr-admin input.agr-filled,.agr-admin select.agr-filled,.agr-admin textarea.agr-filled{background:#e5f4ea;border-color:#176b3a}
.agr-send-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}
.agr-send-grid .agr-block{margin:0}
.agr-admin .agr-form input[type=checkbox],.agr-admin .agr-field-tools input[type=checkbox],.agr-admin .agr-field-props input[type=checkbox],.agr-check input{width:18px;height:18px;min-width:18px;margin:0;padding:0;accent-color:#143028;flex:none}
.agr-admin .agr-form label:has(> input[type=checkbox]),.agr-admin .agr-field-tools label:has(> input[type=checkbox]),.agr-admin .agr-field-props label:has(> input[type=checkbox]),.agr-check{display:flex;align-items:flex-start;gap:8px;width:auto;max-width:42rem}
.agr-block{margin:0 0 22px;background:#fff;border:1px solid #cfd5d2}
.agr-block>h2,.agr-block>h1{margin:0;padding:12px 16px;background:#143028;color:#fff;font:650 18px/1.3 var(--sans)}
.agr-block-body{padding:16px}
.agr-block .agr-form{max-width:none}
.agr-admin .agr-table{background:#fff}
.agr-admin .agr-table th{background:#143028;color:#fff;letter-spacing:0;text-transform:none;font:650 13px/1.3 var(--sans)}
.agr-admin dt{font:650 14px/1.3 var(--sans);letter-spacing:0;text-transform:none;color:#143028}
.agr-admin label span{letter-spacing:0;text-transform:none}
.agr-status{display:inline-block;padding:3px 8px;font:650 13px/1.3 var(--sans);background:#e7ece9;color:#143028}
.agr-status.signed,.agr-status.paid{background:#176b3a;color:#fff}
.agr-status.pending,.agr-status.viewed,.agr-status.sent{background:#F0D24A;color:#143028}
.agr-status.void,.agr-status.rejected{background:#a32020;color:#fff}
.agr-totals td{background:#fff}
.agr-sign-stage{display:grid;gap:16px;max-width:920px;margin:0 auto}
.agr-consent,.agr-adopt,.agr-doc-stage{background:#fff;border:1px solid #cfd5d2}
.agr-consent>h2,.agr-adopt>h2,.agr-doc-stage>h2{margin:0;padding:12px 16px;background:#143028;color:#fff;font:650 18px/1.3 var(--sans)}
.agr-consent-body,.agr-adopt-body,.agr-doc-stage-body{padding:16px}
.agr-adopt .agr-preview{background:#fff;border:1.5px solid #143028;color:#143028;min-height:72px}
.agr-legend{display:flex;flex-wrap:wrap;gap:8px 14px;list-style:none;margin:0 0 14px;padding:0}
.agr-legend li{display:flex;align-items:center;gap:6px;color:#14201c;font:600 13px/1.3 var(--sans)}
.agr-swatch{width:16px;height:16px;border:2px solid #143028;background:#F0D24A;display:inline-block}
.agr-swatch.matt{background:#d6e4ff;border-color:#1d4fbf}
.agr-swatch.adam{background:#eadcff;border-color:#6b3fbf}
.agr-swatch.done{background:#e5f4ea;border-color:#176b3a}
.agr-swatch.wait{background:#ececec;border-style:dashed;border-color:#6d6a64}
.agr-guide{background:#143028;border:0;color:#fff}
.agr-guide .agr-check span,.agr-guide #agr-count,.agr-guide .agr-signing p{color:#fff}
.agr-guide #agr-count.ready{color:#b7f0c8}
.agr-sign .agr-guide #agr-next,.agr-sign #agr-adopt-btn{min-height:46px;padding:12px 18px;font-size:14px}
.agr-sign label span{display:block;margin:0 0 6px;color:#143028;font:650 14px/1.3 var(--sans);letter-spacing:0;text-transform:none}
.agr-sign .agr-check span{display:inline;margin:0;font:400 15px/1.45 var(--sans);color:#14201c}
.agr-sign input:not([type=checkbox]):not([type=hidden]),.agr-sign textarea{border:2px solid #8a8680;background:#fff}
.agr-sign input:focus-visible,.agr-sign textarea:focus-visible{outline:3px solid #143028;outline-offset:2px}
.agr-sign input.agr-missing{background:#fff4b8;border-color:#8a6d00}
.agr-sign input.agr-filled{background:#e5f4ea;border-color:#176b3a}
.agr-focus .agr-sign #agr-finish:focus-visible,.agr-focus .agr-sign #agr-finish:focus{outline:3px solid #F0D24A;outline-offset:2px}
.agr-doc-tag.done{background:#e5f4ea;border-color:#176b3a}
.agr-recip{background:#f3f4f6}
body:has(.agr-recip){background:#f3f4f6}
@media (max-width:900px){.agr-send-grid{grid-template-columns:1fr}}
@media (max-width:720px){.agr-admin .agr-form,.agr-form,.agr-fields{grid-template-columns:1fr;max-width:none}.agr-block-body,.agr-consent-body,.agr-adopt-body,.agr-doc-stage-body{padding:12px}}
`;

const AGR_JS = `
(function(){
  var form = document.getElementById('agr-sign-form');
  if (!form || document.getElementById('agr-doc-pages')) return;
  var nameInput = document.getElementById('agr-signer-name');
  var initialsInput = document.getElementById('agr-initials-input');
  var consent = form.querySelector('input[name="consent"]');
  var spotsField = document.getElementById('agr-spots');
  var initialsField = document.getElementById('agr-initials');
  var signatureField = document.getElementById('agr-signature');
  var initialsImageField = document.getElementById('agr-initials-image');
  var adoptedField = document.getElementById('agr-adopted');
  var finish = document.getElementById('agr-finish');
  var nextBtn = document.getElementById('agr-next');
  var adoptBtn = document.getElementById('agr-adopt-btn');
  var count = document.getElementById('agr-count');
  var signPreview = document.getElementById('agr-sign-preview');
  var initPreview = document.getElementById('agr-init-preview');
  var signPad = document.getElementById('agr-pad');
  var initPad = document.getElementById('agr-init-pad');
  var tags = Array.prototype.slice.call(document.querySelectorAll('button.agr-tag[data-spot]'));
  var done = {};
  var adopted = false;
  var drawnSign = '';
  var drawnInit = '';
  function initialsFromName(name){
    return String(name || '').trim().split(/\\s+/).filter(Boolean).map(function(part){ return part.charAt(0).toUpperCase(); }).join('').slice(0, 6);
  }
  function currentInitials(){
    var typed = initialsInput ? String(initialsInput.value || '').trim().toUpperCase().replace(/[^A-Z]/g, '') : '';
    return typed || initialsFromName(nameInput ? nameInput.value : '');
  }
  function cropCanvas(canvas){
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    var data = ctx.getImageData(0, 0, w, h).data;
    var minX = w, minY = h, maxX = -1, maxY = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4;
      if (data[i + 3] > 20 && (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245)) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX < minX) return canvas.toDataURL('image/png');
    minX = Math.max(0, minX - 3); minY = Math.max(0, minY - 3);
    maxX = Math.min(w - 1, maxX + 3); maxY = Math.min(h - 1, maxY + 3);
    var cw = maxX - minX + 1, ch = maxY - minY + 1;
    var out = document.createElement('canvas');
    out.width = cw; out.height = ch;
    out.getContext('2d').drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch);
    return out.toDataURL('image/png');
  }
  function scriptPng(text, width, height, size){
    var canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#0d0d0c';
    ctx.font = '600 ' + size + 'px Helvetica, Arial, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text || ''), 16, height / 2);
    return cropCanvas(canvas);
  }
  function bindPad(pad, onDone){
    if (!pad) return;
    var ctx = pad.getContext('2d');
    var drawing = false;
    function pos(e){
      var r = pad.getBoundingClientRect();
      var src = e.touches && e.touches[0] ? e.touches[0] : e;
      return { x: (src.clientX - r.left) * (pad.width / r.width), y: (src.clientY - r.top) * (pad.height / r.height) };
    }
    function start(e){ drawing = true; var p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); e.preventDefault(); }
    function move(e){ if (!drawing) return; var p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); e.preventDefault(); }
    function end(){ if (!drawing) return; drawing = false; onDone(pad.toDataURL('image/png')); }
    ctx.strokeStyle = '#0d0d0c'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    pad.addEventListener('mousedown', start); pad.addEventListener('mousemove', move); window.addEventListener('mouseup', end);
    pad.addEventListener('touchstart', start, {passive:false}); pad.addEventListener('touchmove', move, {passive:false}); pad.addEventListener('touchend', end);
  }
  function showPreview(box, png, text){
    if (!box) return;
    box.textContent = '';
    if (png) {
      var img = document.createElement('img');
      img.src = png;
      img.alt = text;
      box.appendChild(img);
    } else {
      box.textContent = text || '';
    }
  }
  function refreshPreview(){
    var name = nameInput ? String(nameInput.value || '').trim() : '';
    showPreview(signPreview, drawnSign, name);
    showPreview(initPreview, drawnInit, currentInitials());
  }
  var signing = false;
  function refresh(){
    var required = tags.length;
    var complete = tags.filter(function(tag){ return done[tag.getAttribute('data-spot')]; }).length;
    var tagsDone = required > 0 && complete === required;
    if (count) {
      count.textContent = tagsDone ? ('✓ ' + complete + ' of ' + required + ' required') : (complete + ' of ' + required + ' required');
      count.classList.toggle('ready', tagsDone);
    }
    if (spotsField) spotsField.value = Object.keys(done).join(',');
    if (initialsField) initialsField.value = currentInitials();
    var ready = adopted && tagsDone && consent && consent.checked && nameInput && String(nameInput.value || '').trim().length >= 2 && currentInitials().length >= 2;
    if (finish && !signing) {
      finish.disabled = !ready;
      finish.classList.toggle('ready', ready);
      finish.textContent = 'Sign';
    }
    refreshPreview();
  }
  function apply(tag){
    if (!adopted) { if (adoptBtn) adoptBtn.focus(); return; }
    var spot = tag.getAttribute('data-spot');
    var name = nameInput ? String(nameInput.value || '').trim() : '';
    var png = spot.indexOf('init') >= 0 ? (initialsImageField && initialsImageField.value) : (signatureField && signatureField.value);
    tag.textContent = '';
    if (png) {
      var img = document.createElement('img');
      img.src = png;
      img.alt = spot.indexOf('init') >= 0 ? currentInitials() : name;
      tag.appendChild(img);
    } else {
      tag.textContent = spot.indexOf('init') >= 0 ? currentInitials() : name;
    }
    tag.classList.add('done');
    tag.disabled = true;
    tag.setAttribute('aria-label', (spot.indexOf('init') >= 0 ? 'Initialed, ' : 'Signed, ') + (spot.indexOf('init') >= 0 ? currentInitials() : name));
    done[spot] = true;
    refresh();
  }
  function nextOpen(){
    for (var i = 0; i < tags.length; i++) {
      if (!done[tags[i].getAttribute('data-spot')]) return tags[i];
    }
    return null;
  }
  function adopt(){
    var name = nameInput ? String(nameInput.value || '').trim() : '';
    var initials = currentInitials();
    if (name.length < 2) { if (nameInput) nameInput.focus(); return; }
    if (initials.length < 2) { if (initialsInput) initialsInput.focus(); return; }
    var signPng = drawnSign || scriptPng(name, 640, 160, 72);
    var initPng = drawnInit || scriptPng(initials, 320, 120, 48);
    if (signatureField) signatureField.value = signPng;
    if (initialsImageField) initialsImageField.value = initPng;
    if (initialsField) initialsField.value = initials;
    if (adoptedField) adoptedField.value = '1';
    adopted = true;
    refresh();
    var first = nextOpen();
    if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); first.focus(); }
  }
  bindPad(signPad, function(png){ drawnSign = cropCanvas(signPad); refreshPreview(); });
  bindPad(initPad, function(png){ drawnInit = cropCanvas(initPad); refreshPreview(); });
  var drawSign = document.getElementById('agr-draw-sign');
  var drawInit = document.getElementById('agr-draw-init');
  if (drawSign && signPad) drawSign.addEventListener('click', function(){ signPad.hidden = false; var wrap = document.getElementById('agr-clear-wrap'); if (wrap) wrap.hidden = false; signPad.focus(); });
  if (drawInit && initPad) drawInit.addEventListener('click', function(){ initPad.hidden = false; var wrap = document.getElementById('agr-clear-init-wrap'); if (wrap) wrap.hidden = false; initPad.focus(); });
  var clearSign = document.getElementById('agr-clear');
  var clearInit = document.getElementById('agr-clear-init');
  if (clearSign && signPad) clearSign.addEventListener('click', function(){ signPad.getContext('2d').clearRect(0, 0, signPad.width, signPad.height); drawnSign = ''; refreshPreview(); });
  if (clearInit && initPad) clearInit.addEventListener('click', function(){ initPad.getContext('2d').clearRect(0, 0, initPad.width, initPad.height); drawnInit = ''; refreshPreview(); });
  tags.forEach(function(tag){ tag.addEventListener('click', function(){ apply(tag); }); });
  if (adoptBtn) adoptBtn.addEventListener('click', adopt);
  if (nextBtn) nextBtn.addEventListener('click', function(){
    if (!adopted) { if (adoptBtn) adoptBtn.focus(); return; }
    var tag = nextOpen();
    if (!tag) { if (finish && !finish.disabled) finish.focus(); return; }
    tag.scrollIntoView({ block: 'center', behavior: 'smooth' });
    tag.focus();
  });
  if (nameInput) nameInput.addEventListener('input', function(){
    if (initialsInput && !initialsInput.dataset.touched) initialsInput.value = initialsFromName(nameInput.value);
    adopted = false;
    if (adoptedField) adoptedField.value = '';
    refresh();
  });
  if (initialsInput) initialsInput.addEventListener('input', function(){ initialsInput.dataset.touched = '1'; adopted = false; if (adoptedField) adoptedField.value = ''; refresh(); });
  if (consent) consent.addEventListener('change', refresh);
  form.addEventListener('submit', function(e){
    if (signing) { e.preventDefault(); return; }
    refresh();
    if (finish && finish.disabled) { e.preventDefault(); return; }
    signing = true;
    if (finish) {
      finish.disabled = true;
      finish.classList.add('ready', 'signing');
      finish.textContent = 'Signing...';
      finish.setAttribute('aria-busy', 'true');
    }
    var box = document.getElementById('agr-signing');
    if (box) box.hidden = false;
    var status = document.getElementById('agr-signing-status');
    if (status) status.textContent = 'Saving your signed agreement, this can take a few seconds.';
    e.preventDefault();
    setTimeout(function(){ form.submit(); }, 400);
  });
  refresh();
  if (nameInput) nameInput.focus();
})();

(function(){
  var list = document.querySelector('.agr-sales-tabs');
  if (!list) return;
  var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
  function select(tab, focus, update){
    tabs.forEach(function(t){
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.setAttribute('tabindex', on ? '0' : '-1');
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
    if (update) {
      var u = new URL(window.location.href);
      var id = tab.getAttribute('data-tab');
      if (id === 'deals') u.searchParams.delete('tab'); else u.searchParams.set('tab', id);
      u.hash = '';
      if (id !== (new URL(window.location.href).searchParams.get('tab') || 'deals')) u.searchParams.delete('msg');
      window.history.replaceState(null, '', u.pathname + u.search);
    }
  }
  tabs.forEach(function(tab, i){
    tab.addEventListener('click', function(e){
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      select(tab, false, true);
    });
    tab.addEventListener('keydown', function(e){
      var next = -1;
      if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); select(tab, true, true); return; }
      if (next >= 0) { e.preventDefault(); select(tabs[next], true, true); }
    });
  });
})();

(function(){
  var selects = document.querySelectorAll('select[data-agr-kind]');
  function sync(sel){
    var vendor = sel.value === 'vendor';
    var form = sel.form;
    if (!form) return;
    form.querySelectorAll('[data-agr-fields]').forEach(function(box){
      var on = box.getAttribute('data-agr-fields') === (vendor ? 'vendor' : 'plan');
      box.hidden = !on;
      box.querySelectorAll('input,select,textarea').forEach(function(el){
        el.disabled = !on;
        if (el.getAttribute('data-agr-required') === '1') el.required = on;
      });
    });
  }
  selects.forEach(function(sel){
    sel.addEventListener('change', function(){ sync(sel); });
    sync(sel);
  });
})();

(function(){
  function contactsFor(form){
    var node = form.querySelector('[data-agr-contacts]');
    if (!node) return [];
    try { return JSON.parse(node.textContent || '[]'); } catch (e) { return []; }
  }
  function setVal(form, name, value){
    var el = form.querySelector('[name="' + name + '"]');
    if (el) el.value = value || '';
  }
  function fill(form, clear){
    var sel = form.querySelector('select[data-agr-contact]');
    var id = sel ? String(sel.value || '') : '';
    var row = null;
    contactsFor(form).forEach(function(contact){ if (String(contact.id) === id) row = contact; });
    var names = ['customer_name','customer_email','business_name','creator_name','brand_name','social_handle','creator_email','creator_phone'];
    if (!id || clear || !row) {
      names.forEach(function(name){ setVal(form, name, ''); });
      return;
    }
    setVal(form, 'customer_name', row.name);
    setVal(form, 'customer_email', row.email);
    setVal(form, 'business_name', row.company || row.name);
    setVal(form, 'creator_name', row.name);
    setVal(form, 'brand_name', row.company || row.name);
    setVal(form, 'social_handle', row.handle);
    setVal(form, 'creator_email', row.email);
    setVal(form, 'creator_phone', row.phone);
  }
  document.querySelectorAll('select[data-agr-contact]').forEach(function(sel){
    sel.addEventListener('change', function(){ fill(sel.form, !sel.value); });
  });
  document.querySelectorAll('select[data-agr-kind]').forEach(function(sel){
    sel.addEventListener('change', function(){
      var contact = sel.form && sel.form.querySelector('select[data-agr-contact]');
      if (contact && contact.value) fill(sel.form, false);
    });
  });
})();

(function(){
  var varCount = document.getElementById('agr-var-count');
  if (varCount) {
    var form = varCount.closest('form');
    function refreshVars(){
      var names = ['customer_name', 'business_name', 'customer_email'];
      var empty = names.filter(function(name){ var input = form && form.querySelector('[name="' + name + '"]'); return !input || !String(input.value || '').trim(); }).length;
      varCount.textContent = String(empty);
      var search = document.getElementById('agr-var-search');
      var q = search ? String(search.value || '').toLowerCase() : '';
      varCount.parentNode.querySelectorAll('.agr-var-row').forEach(function(row){ row.hidden = q && row.textContent.toLowerCase().indexOf(q) < 0; });
    }
    if (form) form.addEventListener('input', refreshVars);
    refreshVars();
  }
  document.querySelectorAll('[data-agr-approve]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var dialog = document.getElementById('agr-approve-dialog');
      var form = document.getElementById('agr-approve-form');
      var id = (location.pathname.match(/deals\\/(\\d+)/) || [])[1];
      if (!dialog || !form || !id) return;
      form.action = '/admin/deals/' + id + '/' + btn.getAttribute('data-agr-approve');
      if (dialog.showModal) dialog.showModal();
    });
  });
  document.querySelectorAll('form[action="/admin/deals/new"]').forEach(function(form){
    form.addEventListener('submit', function(){
      var btn = form.querySelector('button[data-agr-send]');
      if (!btn || btn.disabled) return;
      btn.disabled = true;
      btn.textContent = 'Sending...';
    });
  });
})();

(function(){
  var root = document.getElementById('agr-doc-pages');
  if (!root) return;
  var side = document.getElementById('agr-side');
  var burger = document.getElementById('agr-burger');
  var closeSide = document.getElementById('agr-side-close');
  function setSide(open){
    if (!side) return;
    side.hidden = !open;
    if (burger) burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (burger) burger.addEventListener('click', function(){ setSide(side && side.hidden); });
  if (closeSide) closeSide.addEventListener('click', function(){ setSide(false); if (burger) burger.focus(); });
  root.querySelectorAll('.agr-thumb').forEach(function(btn){
    btn.addEventListener('click', function(){
      var page = document.getElementById('agr-page-' + btn.getAttribute('data-page'));
      root.querySelectorAll('.agr-thumb').forEach(function(other){ other.classList.toggle('on', other === btn); });
      if (page) page.scrollIntoView({ block: 'start', behavior: 'smooth' });
      setSide(false);
    });
  });
  var printBtn = document.getElementById('agr-print');
  if (printBtn) printBtn.addEventListener('click', function(){ window.print(); });
  var missing = false;
  root.querySelectorAll('img[data-agr-page-img]').forEach(function(img){
    img.addEventListener('error', function(){ missing = true; img.hidden = true; var canvas = img.parentNode.querySelector('canvas'); if (canvas) canvas.hidden = false; });
  });
  function fallbackPdf(){
    if (!missing) return;
    import('/agreement-assets/pdf.min.mjs').then(function(pdfjsLib){
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/agreement-assets/pdf.worker.min.mjs';
      return pdfjsLib.getDocument(root.getAttribute('data-pdf')).promise;
    }).then(function(pdf){
      var chain = Promise.resolve();
      Array.prototype.forEach.call(root.querySelectorAll('.agr-pdf-page'), function(pageEl){
        chain = chain.then(function(){
          return pdf.getPage(Number(pageEl.getAttribute('data-page'))).then(function(pdfPage){
            var canvas = pageEl.querySelector('canvas');
            var viewport = pdfPage.getViewport({ scale: 816 / pdfPage.getViewport({ scale: 1 }).width });
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            canvas.hidden = false;
            return pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise;
          });
        });
      });
      return chain;
    }).catch(function(){});
  }
  setTimeout(fallbackPdf, 800);
  var form = document.getElementById('agr-sign-form');
  if (!form) return;
  var fieldsField = document.getElementById('agr-fields');
  var finish = document.getElementById('agr-finish');
  var nextBtn = document.getElementById('agr-next');
  var count = document.getElementById('agr-count');
  var adoptBtn = document.getElementById('agr-adopt-btn');
  var nameInput = document.getElementById('agr-signer-name');
  var initialsInput = document.getElementById('agr-initials-input');
  var signatureField = document.getElementById('agr-signature');
  var initialsImageField = document.getElementById('agr-initials-image');
  var adoptedField = document.getElementById('agr-adopted');
  var consent = form.querySelector('input[name="consent"]');
  var tags = Array.prototype.slice.call(root.querySelectorAll('.agr-doc-tag'));
  var done = {};
  var adopted = false;
  function requiredTags(){ return tags.filter(function(tag){ return tag.getAttribute('data-required') === '1'; }); }
  function refresh(){
    var req = requiredTags();
    var complete = req.filter(function(tag){ return done[tag.getAttribute('data-field-id')]; }).length;
    var readyTags = req.length > 0 && complete === req.length;
    if (count) {
      count.textContent = (readyTags ? '✓ ' : '') + complete + ' of ' + req.length + ' required';
      count.classList.toggle('ready', readyTags);
    }
    if (fieldsField) fieldsField.value = Object.keys(done).join(',');
    var ready = adopted && readyTags && consent && consent.checked && nameInput && String(nameInput.value || '').trim().length >= 2;
    if (finish) { finish.disabled = !ready; finish.classList.toggle('ready', ready); finish.textContent = 'Sign'; }
    var current = adopted ? nextOpen() : null;
    tags.forEach(function(tag){ tag.classList.toggle('current', tag === current); });
  }
  function placeTags(){
    Array.prototype.forEach.call(root.querySelectorAll('.agr-pdf-page'), function(page){
      var canvas = page.querySelector('canvas');
      if (!canvas || !canvas.width) return;
      var scale = canvas.clientWidth / (canvas.width / (window.devicePixelRatio || 1));
      var pageH = canvas.height / (window.devicePixelRatio || 1);
      Array.prototype.forEach.call(page.querySelectorAll('.agr-doc-tag'), function(tag){
        var x = Number(tag.getAttribute('data-x')) * scale;
        var y = (pageH - Number(tag.getAttribute('data-y')) - Number(tag.getAttribute('data-h'))) * scale;
        tag.style.left = x + 'px';
        tag.style.top = y + 'px';
        tag.style.width = (Number(tag.getAttribute('data-w')) * scale) + 'px';
        tag.style.height = (Number(tag.getAttribute('data-h')) * scale) + 'px';
      });
    });
  }
  function apply(tag){
    if (!adopted) { if (adoptBtn) adoptBtn.focus(); return; }
    var kind = tag.getAttribute('data-field-type');
    var png = kind === 'initials' ? (initialsImageField && initialsImageField.value) : (signatureField && signatureField.value);
    if ((kind === 'signature' || kind === 'initials') && png) {
      tag.textContent = '';
      var img = document.createElement('img');
      img.src = png;
      img.alt = kind === 'initials' ? 'Initials' : 'Signature';
      tag.appendChild(img);
    }
    tag.classList.add('done');
    done[tag.getAttribute('data-field-id')] = true;
    refresh();
  }
  function nextOpen(){
    for (var i = 0; i < tags.length; i++) if (!done[tags[i].getAttribute('data-field-id')] && tags[i].getAttribute('data-required') === '1') return tags[i];
    return null;
  }
  tags.forEach(function(tag){ tag.addEventListener('click', function(){ apply(tag); }); });
  if (nextBtn) nextBtn.addEventListener('click', function(){
    if (!adopted) { if (adoptBtn) adoptBtn.focus(); return; }
    var tag = nextOpen();
    if (!tag) { if (finish && !finish.disabled) finish.focus(); return; }
    tag.scrollIntoView({ block: 'center', behavior: 'smooth' });
    tag.focus();
  });
  function cropCanvas(canvas){
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    var data = ctx.getImageData(0, 0, w, h).data;
    var minX = w, minY = h, maxX = -1, maxY = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4;
      if (data[i + 3] > 20 && (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245)) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX < minX) return canvas.toDataURL('image/png');
    minX = Math.max(0, minX - 3); minY = Math.max(0, minY - 3);
    maxX = Math.min(w - 1, maxX + 3); maxY = Math.min(h - 1, maxY + 3);
    var cw = maxX - minX + 1, ch = maxY - minY + 1;
    var out = document.createElement('canvas');
    out.width = cw; out.height = ch;
    out.getContext('2d').drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch);
    return out.toDataURL('image/png');
  }
  function scriptPng(text, width, height){
    var canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#0d0d0c';
    ctx.font = '600 72px Helvetica, Arial, sans-serif';
    ctx.fillText(String(text || ''), 16, height / 2 + 18);
    return cropCanvas(canvas);
  }
  var drawnSign = '';
  var drawnInit = '';
  function bindPad(pad, onDone){
    if (!pad) return;
    var ctx = pad.getContext('2d');
    var drawing = false;
    function pos(e){
      var r = pad.getBoundingClientRect();
      var src = e.touches && e.touches[0] ? e.touches[0] : e;
      return { x: (src.clientX - r.left) * (pad.width / r.width), y: (src.clientY - r.top) * (pad.height / r.height) };
    }
    ctx.strokeStyle = '#0d0d0c'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function start(e){ drawing = true; var p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); e.preventDefault(); }
    function move(e){ if (!drawing) return; var p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); e.preventDefault(); }
    function end(){ if (!drawing) return; drawing = false; onDone(pad.toDataURL('image/png')); }
    pad.addEventListener('mousedown', start); pad.addEventListener('mousemove', move); window.addEventListener('mouseup', end);
    pad.addEventListener('touchstart', start, {passive:false}); pad.addEventListener('touchmove', move, {passive:false}); pad.addEventListener('touchend', end);
  }
  bindPad(document.getElementById('agr-pad'), function(){ drawnSign = cropCanvas(document.getElementById('agr-pad')); });
  bindPad(document.getElementById('agr-init-pad'), function(){ drawnInit = cropCanvas(document.getElementById('agr-init-pad')); });
  var drawSign = document.getElementById('agr-draw-sign');
  var drawInit = document.getElementById('agr-draw-init');
  if (drawSign) drawSign.addEventListener('click', function(){ var pad = document.getElementById('agr-pad'); if (pad) pad.hidden = false; });
  if (drawInit) drawInit.addEventListener('click', function(){ var pad = document.getElementById('agr-init-pad'); if (pad) pad.hidden = false; });
  if (adoptBtn) adoptBtn.addEventListener('click', function(){
    var name = nameInput ? String(nameInput.value || '').trim() : '';
    if (name.length < 2) { if (nameInput) nameInput.focus(); return; }
    var initials = initialsInput && String(initialsInput.value || '').trim() ? String(initialsInput.value || '').trim().toUpperCase() : name.split(/\\s+/).map(function(p){ return p.charAt(0); }).join('').slice(0, 6);
    if (signatureField) signatureField.value = drawnSign || scriptPng(name, 640, 160);
    if (initialsImageField) initialsImageField.value = drawnInit || scriptPng(initials, 320, 120);
    if (initialsFieldSafe()) document.getElementById('agr-initials').value = initials;
    if (adoptedField) adoptedField.value = '1';
    adopted = true;
    refresh();
    var first = nextOpen();
    if (first) { first.scrollIntoView({ block: 'center' }); first.focus(); }
  });
  function initialsFieldSafe(){ return document.getElementById('agr-initials'); }
  if (consent) consent.addEventListener('change', refresh);
  var signing = false;
  form.addEventListener('submit', function(e){
    if (signing) { e.preventDefault(); return; }
    refresh();
    if (finish && finish.disabled) { e.preventDefault(); return; }
    signing = true;
    if (finish) { finish.disabled = true; finish.classList.add('ready', 'signing'); finish.textContent = 'Signing...'; finish.setAttribute('aria-busy', 'true'); }
    var box = document.getElementById('agr-signing');
    if (box) box.hidden = false;
    e.preventDefault();
    setTimeout(function(){ form.submit(); }, 400);
  });
  refresh();
})();

(function(){
  var editor = document.getElementById('agr-field-editor');
  if (!editor) return;
  var pagesEl = document.getElementById('agr-field-pages');
  var status = document.getElementById('agr-field-status');
  var fields = [];
  try { fields = JSON.parse(document.getElementById('agr-field-data').textContent || '[]'); } catch (e) { fields = []; }
  var pageCount = Number(editor.getAttribute('data-pages') || 1);
  var selected = null;
  var props = document.getElementById('agr-field-props');
  function showProps(){
    if (!props) return;
    props.hidden = !selected;
    if (!selected) return;
    document.getElementById('agr-prop-role').value = selected.role || 'customer';
    document.getElementById('agr-prop-access').value = selected.access || (selected.required ? 'required' : 'optional');
    document.getElementById('agr-prop-placeholder').value = selected.placeholder || '';
    document.getElementById('agr-prop-date').value = selected.date_format || 'MM / DD / YYYY';
    document.getElementById('agr-prop-autofill').checked = selected.autofill_signed !== false && selected.autofill_signed !== 0;
    document.getElementById('agr-prop-id').value = selected.field_key || '';
  }
  function bindProps(){
    if (!props) return;
    ['agr-prop-role','agr-prop-access','agr-prop-placeholder','agr-prop-date','agr-prop-id'].forEach(function(id){
      document.getElementById(id).addEventListener('change', function(){
        if (!selected) return;
        selected.role = document.getElementById('agr-prop-role').value;
        selected.access = document.getElementById('agr-prop-access').value;
        selected.required = selected.access === 'required';
        selected.placeholder = document.getElementById('agr-prop-placeholder').value;
        selected.date_format = document.getElementById('agr-prop-date').value;
        selected.field_key = document.getElementById('agr-prop-id').value;
        selected.autofill_signed = document.getElementById('agr-prop-autofill').checked;
        renderBoxes();
      });
    });
    document.getElementById('agr-prop-copy').addEventListener('click', function(){ if (selected) navigator.clipboard && navigator.clipboard.writeText(JSON.stringify(selected)); });
    document.getElementById('agr-prop-dup').addEventListener('click', function(){ if (!selected) return; var copy = JSON.parse(JSON.stringify(selected)); copy.x += 12; copy.y -= 12; fields.push(copy); selected = copy; renderBoxes(); showProps(); });
    document.getElementById('agr-prop-del').addEventListener('click', function(){ fields = fields.filter(function(f){ return f !== selected; }); selected = null; renderBoxes(); showProps(); });
  }
  bindProps();
  document.querySelectorAll('[data-agr-palette]').forEach(function(btn){
    btn.addEventListener('click', function(){
      document.getElementById('agr-field-type').value = btn.getAttribute('data-agr-palette') === 'date' ? 'date' : btn.getAttribute('data-agr-palette');
      fields.push(currentField(1));
      selected = fields[fields.length - 1];
      renderBoxes();
      showProps();
    });
  });
  var more = document.getElementById('agr-palette-more');
  if (more) more.addEventListener('click', function(){ var extra = document.getElementById('agr-palette-extra'); extra.hidden = !extra.hidden; more.setAttribute('aria-expanded', extra.hidden ? 'false' : 'true'); });
  function pdfBox(pageEl, field){
    var canvas = pageEl.querySelector('canvas');
    var scale = canvas.clientWidth / Number(pageEl.getAttribute('data-pdf-width') || 612);
    var pageH = Number(pageEl.getAttribute('data-pdf-height') || 792);
    var box = document.createElement('button');
    box.type = 'button';
    box.className = 'agr-field-box' + (field === selected ? ' selected' : '');
    box.setAttribute('data-role', field.role || 'customer');
    box.innerHTML = (field.label || field.field_type);
    box.addEventListener('click', function(){ selected = field; showProps(); renderBoxes(); });
    box.style.left = (field.x * scale) + 'px';
    box.style.top = ((pageH - field.y - field.h) * scale) + 'px';
    box.style.width = (field.w * scale) + 'px';
    box.style.height = (field.h * scale) + 'px';
    box.addEventListener('keydown', function(e){
      var step = e.shiftKey ? 10 : 2;
      if (e.key === 'ArrowLeft') field.x -= step;
      else if (e.key === 'ArrowRight') field.x += step;
      else if (e.key === 'ArrowUp') field.y += step;
      else if (e.key === 'ArrowDown') field.y -= step;
      else if (e.key === 'Delete' || e.key === 'Backspace') { fields = fields.filter(function(f){ return f !== field; }); renderBoxes(); return; }
      else return;
      e.preventDefault();
      renderBoxes();
    });
    var drag = null;
    box.addEventListener('pointerdown', function(e){
      drag = { x: e.clientX, y: e.clientY, fx: field.x, fy: field.y, scale: scale };
      box.setPointerCapture(e.pointerId);
    });
    box.addEventListener('pointermove', function(e){
      if (!drag) return;
      field.x = drag.fx + (e.clientX - drag.x) / drag.scale;
      field.y = drag.fy - (e.clientY - drag.y) / drag.scale;
      renderBoxes();
    });
    box.addEventListener('pointerup', function(){ drag = null; });
    var handle = document.createElement('span');
    handle.className = 'agr-resize';
    handle.setAttribute('aria-hidden', 'true');
    box.appendChild(handle);
    var sizing = null;
    handle.addEventListener('pointerdown', function(e){
      e.stopPropagation();
      sizing = { x: e.clientX, y: e.clientY, w: field.w, h: field.h, scale: scale };
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', function(e){
      if (!sizing) return;
      field.w = Math.max(12, sizing.w + (e.clientX - sizing.x) / sizing.scale);
      field.h = Math.max(10, sizing.h + (e.clientY - sizing.y) / sizing.scale);
      renderBoxes();
    });
    handle.addEventListener('pointerup', function(){ sizing = null; });
    return box;
  }
  function renderBoxes(){
    Array.prototype.forEach.call(pagesEl.querySelectorAll('.agr-pdf-page'), function(pageEl){
      var tags = pageEl.querySelector('.agr-pdf-tags');
      tags.innerHTML = '';
      var page = Number(pageEl.getAttribute('data-page'));
      fields.filter(function(f){ return Number(f.page) === page; }).forEach(function(f){ tags.appendChild(pdfBox(pageEl, f)); });
    });
  }
  function currentField(page){
    return {
      page: page,
      field_type: document.getElementById('agr-field-type').value,
      role: document.getElementById('agr-field-role').value,
      merge_var: document.getElementById('agr-field-merge').value,
      required: document.getElementById('agr-field-required').checked,
      access: document.getElementById('agr-field-required').checked ? 'required' : 'optional',
      cover_text: document.getElementById('agr-field-cover').checked,
      placeholder: '',
      date_format: 'MM / DD / YYYY',
      autofill_signed: true,
      field_key: '',
      x: 72, y: 72, w: 160, h: 28,
      label: document.getElementById('agr-field-type').value
    };
  }
  document.getElementById('agr-field-add').addEventListener('click', function(){
    fields.push(currentField(1));
    renderBoxes();
  });
  document.getElementById('agr-field-initials').addEventListener('click', function(){
    var role = document.getElementById('agr-field-role').value;
    for (var p = 1; p <= pageCount; p++) fields.push({ page: p, field_type: 'initials', role: role, required: true, merge_var: '', cover_text: false, x: 58, y: 28, w: 54, h: 22, label: 'Initials' });
    renderBoxes();
  });
  document.getElementById('agr-field-save').addEventListener('click', function(){
    fetch('/admin/agreements/documents/' + editor.getAttribute('data-template-id') + '/fields', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fields: fields, require_approval: !!(document.getElementById('agr-require-approval') && document.getElementById('agr-require-approval').checked) })
    }).then(function(r){ return r.json(); }).then(function(j){ if (status) status.textContent = j.ok ? 'Looks good. Fields saved.' : 'Fields could not be saved.'; });
  });
  import('/agreement-assets/pdf.min.mjs').then(function(pdfjsLib){
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/agreement-assets/pdf.worker.min.mjs';
    return pdfjsLib.getDocument(editor.getAttribute('data-pdf')).promise;
  }).then(function(pdf){
    var chain = Promise.resolve();
    for (var i = 1; i <= pdf.numPages; i++) (function(n){
      chain = chain.then(function(){
        return pdf.getPage(n).then(function(pdfPage){
          var viewport = pdfPage.getViewport({ scale: 1.15 });
          var wrap = document.createElement('div');
          wrap.className = 'agr-pdf-page';
          wrap.setAttribute('data-page', String(n));
          var baseViewport = pdfPage.getViewport({ scale: 1 });
          wrap.setAttribute('data-pdf-width', String(baseViewport.width));
          wrap.setAttribute('data-pdf-height', String(baseViewport.height));
          var canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          var tags = document.createElement('div');
          tags.className = 'agr-pdf-tags';
          wrap.appendChild(canvas);
          wrap.appendChild(tags);
          pagesEl.appendChild(wrap);
          return pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise.then(function(){
            return { page: n, jpeg: canvas.toDataURL('image/jpeg', 0.82) };
          });
        });
      });
    })(i);
    return chain.then(function(){
      var shots = [];
      Array.prototype.forEach.call(pagesEl.querySelectorAll('.agr-pdf-page'), function(pageEl){
        var canvas = pageEl.querySelector('canvas');
        shots.push({ page: Number(pageEl.getAttribute('data-page')), jpeg: canvas.toDataURL('image/jpeg', 0.82) });
      });
      return fetch('/admin/agreements/documents/' + editor.getAttribute('data-template-id') + '/pages', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pages: shots })
      });
    });
  }).then(function(){
    if (fields.length) { renderBoxes(); return; }
    return import('/agreement-assets/pdf.min.mjs').then(function(pdfjsLib){
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/agreement-assets/pdf.worker.min.mjs';
      return pdfjsLib.getDocument(editor.getAttribute('data-pdf')).promise;
    }).then(function(pdf){
      var lines = [];
      var chain = Promise.resolve();
      for (var n = 1; n <= pdf.numPages; n++) (function(pageNo){
        chain = chain.then(function(){
          return pdf.getPage(pageNo).then(function(pdfPage){
            return pdfPage.getTextContent().then(function(content){
              var viewport = pdfPage.getViewport({ scale: 1 });
              (content.items || []).forEach(function(item){
                if (!item.str || !String(item.str).trim()) return;
                lines.push({ page: pageNo, text: item.str, x: item.transform[4], y: item.transform[5], w: item.width || 40, h: item.height || 12, pageWidth: viewport.width, pageHeight: viewport.height });
              });
            });
          });
        });
      })(n);
      return chain.then(function(){
        return fetch('/admin/agreements/documents/' + editor.getAttribute('data-template-id') + '/detect', {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines: lines })
        }).then(function(r){ return r.json(); }).then(function(j){ if (j && j.fields) fields = j.fields; });
      });
    }).then(renderBoxes);
  }).catch(function(){ if (status) status.textContent = 'The PDF pages could not be displayed.'; });
})();

(function(){
  function mark(el){
    if (!el || el.disabled || el.type === 'hidden' || el.type === 'checkbox' || el.type === 'file' || el.type === 'button' || el.type === 'submit') return;
    var value = String(el.value || '').trim();
    var needed = el.required || el.getAttribute('data-agr-required') === '1';
    el.classList.toggle('agr-missing', needed && !value);
    el.classList.toggle('agr-filled', !!value);
  }
  function scan(root){
    Array.prototype.forEach.call((root || document).querySelectorAll('.agr-admin input, .agr-admin select, .agr-admin textarea, .agr-sign input, .agr-sign textarea'), mark);
  }
  document.addEventListener('input', function(e){ mark(e.target); });
  document.addEventListener('change', function(e){ mark(e.target); scan(e.target && e.target.form); });
  scan(document);
})();

`;

function agrNow() { return new Date().toISOString(); }
function agrMoney(cents) { return '$' + (Number(cents || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function agrEsc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function agrEmailOk(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200; }
function agrIsOwner(who, env) { return !!(who && who.role === 'owner' && usersIsOwnerAccount(env, who.email)); }
async function agrCanUse(who, env) { return agrIsOwner(who, env) || await usersHas(who, env, 'agreements'); }
function agrOwnerEmail(env) { return String(env.ADMIN_EMAIL || AGR_OWNER).trim().toLowerCase() || AGR_OWNER; }
async function agrLoginHome(env, hit) {
  if (!hit || hit.role === 'owner') return '/admin';
  const who = { role: hit.role || 'user', email: hit.email };
  if (await usersHas(who, env, 'agreements')) return '/admin/deals';
  return '/admin';
}
function agrSignDate(iso) {
  if (!iso) return '______________';
  return new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'long', day: 'numeric' });
}
function agrVendorComplete(deal) {
  if (!deal || !deal.signed_at) return false;
  const signs = deal._signs || {};
  return !!(signs.matt && signs.matt.signed_at && signs.adam && signs.adam.signed_at);
}
function agrSigningLabel(deal) {
  if (!deal) return '';
  if (deal.status === 'void') return deal.signed_at ? 'Signed, then voided' : 'Void';
  if (agrIsVendor(deal)) {
    if (agrVendorComplete(deal) || deal.status === 'signed') return 'Signed';
    const signs = deal._signs || {};
    const bit = (label, at) => label + (at ? ' signed' : ' pending');
    return [bit('Creator', deal.signed_at), bit('Matt', signs.matt && signs.matt.signed_at), bit('Adam', signs.adam && signs.adam.signed_at)].join(', ');
  }
  if (deal.signed_at || deal.status === 'signed' || deal.status === 'paid' || deal.status === 'active' || deal.status === 'past_due') return 'Signed';
  if (deal.status === 'viewed') return 'Viewed';
  return 'Sent';
}
function agrIsVendor(deal) { return !!(deal && (deal.plan_key === 'vendor' || deal === 'vendor')); }
function agrTypeName(deal) {
  if (agrIsVendor(deal)) return 'Vendor Creator Agreement';
  const key = deal && deal.plan_key ? deal.plan_key : deal;
  return (AGR_PLANS[key] || {}).name || key || '';
}
function agrPaymentLabel(deal) {
  if (!deal) return '';
  if (agrIsVendor(deal)) return 'N/A';
  if (deal.status === 'void') return 'Void';
  if (deal.status === 'past_due') return 'Past due';
  if (deal.paid_at || deal.status === 'paid' || deal.status === 'active') return 'Paid';
  return 'Unpaid';
}
function agrCommissionLabel(deal, comm) {
  if (agrIsVendor(deal)) return 'N/A';
  if (!deal || deal.status === 'void') return 'Void';
  if (comm && comm.status === 'paid') return 'Paid';
  if (comm && comm.status === 'owed') return 'Payable';
  return 'Pending';
}

async function agrSha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function agrToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function agrPublicId() {
  return 'd' + agrToken().slice(0, 16);
}

async function agrEnsure(env) {
  const sql = [
    `CREATE TABLE IF NOT EXISTS agreement_settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT)`,
    `CREATE TABLE IF NOT EXISTS agreement_templates (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, body TEXT NOT NULL, updated_by TEXT, updated_at TEXT)`,
    `CREATE TABLE IF NOT EXISTS agreement_deals (id INTEGER PRIMARY KEY AUTOINCREMENT, public_id TEXT NOT NULL UNIQUE, contact_id INTEGER, customer_name TEXT NOT NULL, business_name TEXT NOT NULL, customer_email TEXT NOT NULL, plan_key TEXT NOT NULL, setup_cents INTEGER NOT NULL, monthly_cents INTEGER NOT NULL, commission_cents INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'sent', rep_email TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, token_expires_at TEXT NOT NULL, rendered_html TEXT, rendered_sha256 TEXT, signer_name TEXT, signer_email TEXT, signed_at TEXT, signer_ip TEXT, signer_ua TEXT, consent_text TEXT, consent_at TEXT, signature_png TEXT, initials_json TEXT, initials_png TEXT, pdf_key TEXT, stripe_customer_id TEXT, stripe_checkout_session_id TEXT, stripe_subscription_id TEXT, stripe_invoice_id TEXT, void_reason TEXT, voided_at TEXT, voided_by TEXT, sent_at TEXT, viewed_at TEXT, paid_at TEXT, created_at TEXT, updated_at TEXT)`,
    `CREATE TABLE IF NOT EXISTS agreement_events (id INTEGER PRIMARY KEY AUTOINCREMENT, deal_id INTEGER NOT NULL, kind TEXT NOT NULL, detail TEXT, actor TEXT, at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS agreement_commissions (id INTEGER PRIMARY KEY AUTOINCREMENT, deal_id INTEGER NOT NULL UNIQUE, rep_email TEXT NOT NULL, amount_cents INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'owed', owed_at TEXT NOT NULL, paid_at TEXT, paid_note TEXT, paid_by TEXT, stripe_invoice_id TEXT, created_at TEXT)`,
    `CREATE TABLE IF NOT EXISTS agreement_files (key TEXT PRIMARY KEY, content_type TEXT NOT NULL, body BLOB NOT NULL, created_at TEXT)`,
    `CREATE TABLE IF NOT EXISTS agreement_rate_limits (id INTEGER PRIMARY KEY AUTOINCREMENT, bucket TEXT NOT NULL, ip TEXT NOT NULL, at INTEGER NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS agreement_send_locks (lock_key TEXT PRIMARY KEY, deal_id INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS agreement_stripe_events (id TEXT PRIMARY KEY, type TEXT, at TEXT)`,
    `CREATE TABLE IF NOT EXISTS agreement_countersigns (id INTEGER PRIMARY KEY AUTOINCREMENT, deal_id INTEGER NOT NULL, role TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, token_expires_at TEXT NOT NULL, sign_token_enc TEXT, signer_name TEXT, signed_at TEXT, signer_ip TEXT, signer_ua TEXT, consent_text TEXT, consent_at TEXT, signature_png TEXT, initials_json TEXT, initials_png TEXT, created_at TEXT, UNIQUE(deal_id, role))`,
  ];
  for (const s of sql) await env.DB.prepare(s).run();
  await env.DB.prepare(`INSERT OR IGNORE INTO agreement_settings (key, value, updated_at) VALUES ('full_commission_cents', '60000', ?), ('base_commission_cents', '30000', ?), ('premier_commission_cents', '100000', ?), ('sign_ttl_hours', '336', ?)`).bind(agrNow(), agrNow(), agrNow(), agrNow()).run();
  const tpl = await env.DB.prepare(`SELECT id, body, updated_by FROM agreement_templates WHERE slug = 'website-plan'`).first();
  if (!tpl) {
    await env.DB.prepare(`INSERT INTO agreement_templates (slug, title, body, updated_by, updated_at) VALUES ('website-plan', ?, ?, 'system', ?)`).bind(AGR_TEMPLATE_TITLE, AGR_TEMPLATE_BODY, agrNow()).run();
  } else if (String(tpl.updated_by || '') === 'system' && (String(tpl.body || '').includes('DRAFT. Pending legal review') || !String(tpl.body || '').includes('Premier Suite'))) {
    await env.DB.prepare(`UPDATE agreement_templates SET title = ?, body = ?, updated_at = ? WHERE slug = 'website-plan'`).bind(AGR_TEMPLATE_TITLE, AGR_TEMPLATE_BODY, agrNow()).run();
  }
  try {
    await env.DB.prepare(`INSERT OR IGNORE INTO admin_permissions (key, label, sort) VALUES ('agreements', 'Send website plan agreements', 4)`).run();
  } catch (_) { /* permissions table is created by usersEnsure */ }
  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      company TEXT, email TEXT, phone TEXT, social TEXT,
      type TEXT DEFAULT 'other', stage TEXT DEFAULT 'lead', tags TEXT, source TEXT, notes TEXT,
      src_table TEXT, src_id INTEGER,
      created_at TEXT, updated_at TEXT
    )`).run();
  } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE contacts ADD COLUMN owner_email TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_deals ADD COLUMN sign_token_enc TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_deals ADD COLUMN customer_phone TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_deals ADD COLUMN social_handle TEXT').run(); } catch (_) {}
  const vendorTpl = await env.DB.prepare(`SELECT id, body, updated_by FROM agreement_templates WHERE slug = 'vendor-creator'`).first();
  if (!vendorTpl) {
    await env.DB.prepare(`INSERT INTO agreement_templates (slug, title, body, updated_by, updated_at) VALUES ('vendor-creator', ?, ?, 'system', ?)`).bind(AGR_VENDOR_TITLE, AGR_VENDOR_BODY, agrNow()).run();
  } else if (String(vendorTpl.updated_by || '') === 'system' && (!String(vendorTpl.body || '').includes('{{matt_by}}') || !String(vendorTpl.body || '').includes('{{matt_initial_1}}'))) {
    await env.DB.prepare(`UPDATE agreement_templates SET title = ?, body = ?, updated_at = ? WHERE slug = 'vendor-creator'`).bind(AGR_VENDOR_TITLE, AGR_VENDOR_BODY, agrNow()).run();
  }
  try { await env.DB.prepare('ALTER TABLE agreement_deals ADD COLUMN initials_json TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_deals ADD COLUMN initials_png TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_countersigns ADD COLUMN initials_json TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_countersigns ADD COLUMN initials_png TEXT').run(); } catch (_) {}
  const vendorDeals = (await env.DB.prepare(`SELECT * FROM agreement_deals WHERE plan_key = 'vendor' AND status != 'void'`).all()).results || [];
  for (const deal of vendorDeals) await agrEnsureCountersigns(env, deal);
  await agrEnsureDocs(env);
  await agrEnsureConnect(env);
}

async function agrSetting(env, key, fallback) {
  const row = await env.DB.prepare('SELECT value FROM agreement_settings WHERE key = ?').bind(key).first();
  return row && row.value != null ? String(row.value) : fallback;
}
async function agrPlan(env, key) {
  if (key === 'vendor') return { key: 'vendor', name: 'Vendor Creator Agreement', setup_cents: 0, monthly_cents: 0, commission_cents: 0, includes: '' };
  const plan = AGR_PLANS[key];
  if (!plan) return null;
  if (key === 'full') {
    const n = Number(await agrSetting(env, 'full_commission_cents', '60000'));
    return { ...plan, commission_cents: Number.isFinite(n) && n > 0 ? Math.round(n) : 0 };
  }
  if (key === 'premier') {
    const n = Number(await agrSetting(env, 'premier_commission_cents', '100000'));
    return { ...plan, commission_cents: Number.isFinite(n) && n > 0 ? Math.round(n) : 100000 };
  }
  const n = Number(await agrSetting(env, 'base_commission_cents', '30000'));
  return { ...plan, commission_cents: Number.isFinite(n) && n >= 0 ? Math.round(n) : 30000 };
}

async function agrRateLimit(env, bucket, ip, max, windowMs) {
  const now = Date.now();
  await env.DB.prepare('DELETE FROM agreement_rate_limits WHERE at < ?').bind(now - windowMs).run();
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM agreement_rate_limits WHERE bucket = ? AND ip = ? AND at >= ?').bind(bucket, ip, now - windowMs).first();
  if (Number(row && row.n || 0) >= max) return false;
  await env.DB.prepare('INSERT INTO agreement_rate_limits (bucket, ip, at) VALUES (?, ?, ?)').bind(bucket, ip, now).run();
  return true;
}
function agrIp(req) { return String(req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim().slice(0, 80); }

async function agrEvent(env, dealId, kind, detail, actor) {
  await env.DB.prepare('INSERT INTO agreement_events (deal_id, kind, detail, actor, at) VALUES (?, ?, ?, ?, ?)').bind(dealId, kind, detail || '', actor || '', agrNow()).run();
}

function agrCanSeeDeal(who, env, deal) {
  if (!deal) return false;
  if (agrIsOwner(who, env)) return true;
  return !!(who && String(who.email || '').toLowerCase() === String(deal.rep_email || '').toLowerCase());
}

async function agrDealById(env, id) {
  return env.DB.prepare('SELECT * FROM agreement_deals WHERE id = ?').bind(id).first();
}
async function agrDealByTokenHash(env, hash) {
  return env.DB.prepare('SELECT * FROM agreement_deals WHERE token_hash = ?').bind(hash).first();
}

function agrHandle(raw) {
  let handle = String(raw || '').trim().replace(/\s+/g, '');
  if (!handle) return '';
  if (handle.charAt(0) !== '@') handle = '@' + handle;
  return handle.slice(0, 80);
}
function agrPhoneOk(phone) {
  const value = String(phone || '').trim();
  return value.length >= 7 && value.length <= 40 && /^[+0-9().\-\s]+$/.test(value);
}
function agrFill(template, deal, plan) {
  const date = new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'long', day: 'numeric' });
  const handle = agrHandle(deal.social_handle);
  const map = {
    customer_name: deal.customer_name,
    business_name: deal.business_name,
    plan_name: plan && plan.name,
    setup_price: agrMoney(deal.setup_cents),
    monthly_price: agrMoney(deal.monthly_cents) + ' per month',
    date,
    includes: plan && plan.includes,
    creator_name: deal.customer_name,
    brand: deal.business_name,
    handle,
    email: deal.customer_email,
    phone: deal.customer_phone,
    matt_by: deal._signs && deal._signs.matt && deal._signs.matt.signed_at ? (deal._signs.matt.signer_name || '_________________________________') : '_________________________________',
    matt_date: agrSignDate(deal._signs && deal._signs.matt && deal._signs.matt.signed_at),
    adam_by: deal._signs && deal._signs.adam && deal._signs.adam.signed_at ? (deal._signs.adam.signer_name || '_________________________________') : '_________________________________',
    adam_date: agrSignDate(deal._signs && deal._signs.adam && deal._signs.adam.signed_at),
    creator_by: deal.signed_at ? (deal.signer_name || '_________________________________') : '_________________________________',
    creator_date: agrSignDate(deal.signed_at),
    initial_1: agrInitialValue(deal, '1'),
    initial_2: agrInitialValue(deal, '2'),
    initial_3: agrInitialValue(deal, '3'),
    matt_initial_1: agrCounterInitial(deal, 'matt', '1'),
    matt_initial_2: agrCounterInitial(deal, 'matt', '2'),
    matt_initial_3: agrCounterInitial(deal, 'matt', '3'),
    adam_initial_1: agrCounterInitial(deal, 'adam', '1'),
    adam_initial_2: agrCounterInitial(deal, 'adam', '2'),
    adam_initial_3: agrCounterInitial(deal, 'adam', '3'),
  };
  let text = String(template || '').replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/g, (_, k) => (map[k] != null ? String(map[k]) : ''));
  const first = String(deal.customer_name || '').trim().split(/\s+/)[0] || '';
  const senderFirst = String(deal.rep_email || '').split('@')[0] || '';
  const tokens = {
    'Customer.FirstName': first,
    'Customer.Company': deal.business_name || '',
    'Customer.Email': deal.customer_email || '',
    'Sender.FirstName': senderFirst,
  };
  let custom = {};
  try { custom = JSON.parse(deal.variables_json || '{}') || {}; } catch (_) { custom = {}; }
  text = text.replace(/\[([A-Za-z0-9_.]+)\]/g, (_, key) => {
    if (tokens[key] != null) return String(tokens[key]);
    if (custom[key] != null) return String(custom[key]);
    return '';
  });
  if (!agrIsVendor(deal) && !text.includes('Client signature:')) {
    text += '\n\nClient initials: ' + agrInitialValue(deal, '1') + '\nClient signature: ' + (deal.signed_at ? (deal.signer_name || '_________________________________') : '_________________________________') + '\nDate: ' + agrSignDate(deal.signed_at);
  }
  return text;
}
function agrInitialsMap(source) {
  try { return JSON.parse(source && source.initials_json || '{}') || {}; } catch (_) { return {}; }
}
function agrInitialValue(deal, page) {
  const row = agrInitialsMap(deal)[page];
  return row && row.value ? String(row.value) : '______';
}
function agrCounterInitial(deal, role, page) {
  const row = deal && deal._signs && deal._signs[role];
  if (!row || !row.signed_at) return '______';
  const mark = agrInitialsMap(row)[page];
  return mark && mark.value ? String(mark.value) : '______';
}
function agrInitialsFromName(name) {
  return String(name || '').trim().split(/\s+/).filter(Boolean).map((part) => part.charAt(0).toUpperCase()).join('').slice(0, 6);
}
function agrRequiredSpots(role) {
  if (role === 'creator') return ['init1', 'init2', 'init3', 'sign'];
  if (role === 'matt') return ['minit1', 'minit2', 'minit3', 'sign'];
  if (role === 'adam') return ['ainit1', 'ainit2', 'ainit3', 'sign'];
  return ['init1', 'sign'];
}
function agrSignRole(deal, countersign) {
  if (countersign && countersign.role === 'matt') return 'matt';
  if (countersign && countersign.role === 'adam') return 'adam';
  return agrIsVendor(deal) ? 'creator' : 'client';
}
function agrPngOk(value) {
  const raw = String(value || '');
  return raw.startsWith('data:image/png;base64,') && raw.length > 40 && raw.length <= 200000;
}
function agrInkImg(png, alt) {
  if (!agrPngOk(png)) return '';
  return `<img class="agr-ink" src="${png}" alt="${agrEsc(alt)}">`;
}
function agrDocHtml(text, role, deal, interactive) {
  let html = agrEsc(text);
  const marks = [
    ['@@SIGN_MATT@@', 'matt', 'sign', 'Sign here', 'Sign here, Matthew Morrow'],
    ['@@SIGN_ADAM@@', 'adam', 'sign', 'Sign here', 'Sign here, Adam Vanderloop'],
    ['@@SIGN_CREATOR@@', 'creator', 'sign', 'Sign here', 'Sign here, creator'],
    ['@@SIGN_CLIENT@@', 'client', 'sign', 'Sign here', 'Sign here, client'],
    ['@@INIT1@@', 'creator', 'init1', 'Initial here', 'Initial here, page 1'],
    ['@@INIT2@@', 'creator', 'init2', 'Initial here', 'Initial here, page 2'],
    ['@@INIT3@@', 'creator', 'init3', 'Initial here', 'Initial here, page 3'],
    ['@@CINIT1@@', 'client', 'init1', 'Initial here', 'Initial here, page 1'],
    ['@@MINIT1@@', 'matt', 'minit1', 'Initial here', 'Initial here, page 1, Matthew Morrow'],
    ['@@MINIT2@@', 'matt', 'minit2', 'Initial here', 'Initial here, page 2, Matthew Morrow'],
    ['@@MINIT3@@', 'matt', 'minit3', 'Initial here', 'Initial here, page 3, Matthew Morrow'],
    ['@@AINIT1@@', 'adam', 'ainit1', 'Initial here', 'Initial here, page 1, Adam Vanderloop'],
    ['@@AINIT2@@', 'adam', 'ainit2', 'Initial here', 'Initial here, page 2, Adam Vanderloop'],
    ['@@AINIT3@@', 'adam', 'ainit3', 'Initial here', 'Initial here, page 3, Adam Vanderloop'],
  ];
  for (const [mark, owner, spot, label, aria] of marks) {
    let replacement = agrEsc(label);
    if (interactive && owner === role) {
      replacement = `<button class="agr-tag" type="button" data-spot="${spot}" aria-label="${agrEsc(aria)}">${agrEsc(label)}</button>`;
    } else if (interactive) {
      replacement = `<span class="agr-tag wait" aria-label="${agrEsc(aria)}, waiting">${agrEsc(label)}</span>`;
    }
    html = html.split(agrEsc(mark)).join(replacement);
  }
  return agrInkHtml(html, deal);
}
function agrInkHtml(html, deal) {
  if (!deal) return html;
  const bits = [];
  if (deal.signed_at && agrPngOk(deal.signature_png)) bits.push(['Signature: ' + agrEsc(deal.signer_name || ''), deal.signature_png, (deal.signer_name || 'Signer') + ' signature']);
  if (deal.signed_at && agrPngOk(deal.signature_png)) bits.push(['Client signature: ' + agrEsc(deal.signer_name || ''), deal.signature_png, (deal.signer_name || 'Client') + ' signature']);
  const signs = deal._signs || {};
  if (signs.matt && signs.matt.signed_at && agrPngOk(signs.matt.signature_png)) bits.push(['By: ' + agrEsc(signs.matt.signer_name || ''), signs.matt.signature_png, 'Matthew Morrow signature']);
  if (signs.adam && signs.adam.signed_at && agrPngOk(signs.adam.signature_png)) bits.push(['By: ' + agrEsc(signs.adam.signer_name || ''), signs.adam.signature_png, 'Adam Vanderloop signature']);
  for (const [needle, png, alt] of bits) {
    const img = agrInkImg(png, alt);
    if (img && html.includes(needle)) html = html.replace(needle, needle + ' ' + img);
  }
  const creatorInk = agrInkImg(deal.initials_png, 'Initials');
  if (creatorInk) {
    html = html.replace(/Creator initials: ([A-Z]{1,6})/g, 'Creator initials: $1 ' + creatorInk);
    html = html.replace(/Client initials: ([A-Z]{1,6})/g, 'Client initials: $1 ' + creatorInk);
  }
  const mattInk = signs.matt && agrInkImg(signs.matt.initials_png, 'Matthew Morrow initials');
  const adamInk = signs.adam && agrInkImg(signs.adam.initials_png, 'Adam Vanderloop initials');
  if (mattInk || adamInk) {
    html = html.replace(/SouthBridge initials: Matt ([A-Z_]{1,6}) Adam ([A-Z_]{1,6})/g, (all, matt, adam) => {
      return 'SouthBridge initials: Matt ' + matt + (mattInk && matt !== '______' ? ' ' + mattInk : '') + ' Adam ' + adam + (adamInk && adam !== '______' ? ' ' + adamInk : '');
    });
  }
  return html;
}
function agrInteractiveText(deal, plan, tpl) {
  let text = agrFill(tpl.body, deal, plan);
  const blank = '_________________________________';
  if (agrIsVendor(deal)) {
    if (!(deal._signs && deal._signs.matt && deal._signs.matt.signed_at)) {
      text = text.replace('By: ' + blank, 'By: @@SIGN_MATT@@');
      text = text.replace('Matt ______', 'Matt @@MINIT1@@');
      text = text.replace('Matt ______', 'Matt @@MINIT2@@');
      text = text.replace('Matt ______', 'Matt @@MINIT3@@');
    }
    if (!(deal._signs && deal._signs.adam && deal._signs.adam.signed_at)) {
      text = text.replace('By: ' + blank, 'By: @@SIGN_ADAM@@');
      text = text.replace('Adam ______', 'Adam @@AINIT1@@');
      text = text.replace('Adam ______', 'Adam @@AINIT2@@');
      text = text.replace('Adam ______', 'Adam @@AINIT3@@');
    }
    if (!deal.signed_at) {
      text = text.replace('Signature: ' + blank, 'Signature: @@SIGN_CREATOR@@');
      text = text.replace('Creator initials: ______', 'Creator initials: @@INIT1@@');
      text = text.replace('Creator initials: ______', 'Creator initials: @@INIT2@@');
      text = text.replace('Creator initials: ______', 'Creator initials: @@INIT3@@');
    }
  } else if (!deal.signed_at) {
    text = text.replace('Client initials: ______', 'Client initials: @@CINIT1@@');
    text = text.replace('Client signature: ' + blank, 'Client signature: @@SIGN_CLIENT@@');
  }
  return text;
}

async function agrTemplate(env, deal) {
  await agrEnsure(env);
  const slug = agrIsVendor(deal) ? 'vendor-creator' : 'website-plan';
  return env.DB.prepare('SELECT * FROM agreement_templates WHERE slug = ?').bind(slug).first();
}
function agrKindOptions() {
  return '<option value="base">Base Plan, $399 setup + $99/mo</option><option value="full">Full Business Suite, $799 setup + $299/mo</option><option value="premier">Premier Suite, $1,999 setup + $499/mo</option><option value="vendor">Vendor Creator Agreement</option>';
}
async function agrRecentSend(env, email, planKey, repEmail) {
  const since = new Date(Date.now() - 60000).toISOString();
  return env.DB.prepare(`SELECT id FROM agreement_deals WHERE customer_email = ? AND plan_key = ? AND rep_email = ? AND status != 'void' AND created_at >= ? ORDER BY id DESC LIMIT 1`)
    .bind(email, planKey, repEmail, since).first();
}
async function agrClaimSend(env, lockKey) {
  const now = agrNow();
  const cutoff = new Date(Date.now() - 60000).toISOString();
  try {
    await env.DB.prepare('INSERT INTO agreement_send_locks (lock_key, deal_id, created_at) VALUES (?, 0, ?)').bind(lockKey, now).run();
    return { claimed: true, dealId: 0 };
  } catch (_) {
    const row = await env.DB.prepare('SELECT deal_id, created_at FROM agreement_send_locks WHERE lock_key = ?').bind(lockKey).first();
    if (row && String(row.created_at || '') >= cutoff) return { claimed: false, dealId: Number(row.deal_id || 0) };
    await env.DB.prepare('UPDATE agreement_send_locks SET deal_id = 0, created_at = ? WHERE lock_key = ? AND created_at < ?').bind(now, lockKey, cutoff).run();
    const again = await env.DB.prepare('SELECT deal_id, created_at FROM agreement_send_locks WHERE lock_key = ?').bind(lockKey).first();
    if (again && again.created_at === now && !Number(again.deal_id || 0)) return { claimed: true, dealId: 0 };
    return { claimed: false, dealId: Number(again && again.deal_id || 0) };
  }
}
async function agrDeliverAgreementMail(env, dealId, vendor, email, name, business, handle, plan, link, exp, origin) {
  let mail = { ok: false, error: 'Email did not send.' };
  try {
    const dealMail = await agrDealById(env, dealId);
    const defaultSubject = vendor ? 'Please Sign a SouthBridge Media Vendor Creator Agreement' : 'Please review and sign your SouthBridge Media website plan';
    const defaultText = vendor
      ? 'Hello ' + name + ',\n\nSouthBridge Media sent a Vendor Creator Agreement for ' + business + ' (' + handle + ').\n\nReview and sign here:\n' + link + '\n\nThis link expires on ' + exp + ' UTC.\n\nSouthBridge Media'
      : 'Hello ' + name + ',\n\nSouthBridge Media sent a website plan agreement for ' + business + '.\nPlan: ' + plan.name + '\nSetup: ' + agrMoney(plan.setup_cents) + '\nMonthly: ' + agrMoney(plan.monthly_cents) + '\n\nReview and sign here:\n' + link + '\n\nThis link expires on ' + exp + ' UTC.\n\nSouthBridge Media';
    const customMessage = dealMail && dealMail.email_message ? String(dealMail.email_message) + '\n\nReview and sign here:\n' + link : defaultText;
    mail = await agrSendEmail(env, email, (dealMail && dealMail.email_subject) || defaultSubject, customMessage);
  } catch (err) {
    mail = { ok: false, error: agrMailError(err) };
    console.error('agreement email failed', email, mail.error);
  }
  try {
    if (!mail.ok) await agrEvent(env, dealId, 'email_failed', mail.error, email);
    if (vendor) await agrSendCountersignMail(env, await agrDealById(env, dealId), origin);
  } catch (err) {
    console.error('agreement follow-up failed', dealId, agrMailError(err));
  }
}
async function agrSendContacts(env, who) {
  const owner = agrIsOwner(who, env);
  const email = String(who && who.email || '').toLowerCase();
  const contacts = owner
    ? (await env.DB.prepare('SELECT id, name, company, email, phone, social FROM contacts ORDER BY name COLLATE NOCASE LIMIT 300').all()).results || []
    : (await env.DB.prepare(`SELECT id, name, company, email, phone, social FROM contacts WHERE owner_email IS NULL OR owner_email = '' OR lower(owner_email) = ? ORDER BY name COLLATE NOCASE LIMIT 300`).bind(email).all()).results || [];
  const deals = (await env.DB.prepare('SELECT contact_id, customer_name, business_name, customer_email, customer_phone, social_handle FROM agreement_deals WHERE contact_id IS NOT NULL ORDER BY id DESC').all()).results || [];
  const latest = {};
  for (const deal of deals) {
    if (deal.contact_id && !latest[deal.contact_id]) latest[deal.contact_id] = deal;
  }
  return contacts.map((contact) => {
    const deal = latest[contact.id] || {};
    return {
      id: contact.id,
      name: contact.name || deal.customer_name || '',
      company: contact.company || deal.business_name || '',
      email: contact.email || deal.customer_email || '',
      phone: contact.phone || deal.customer_phone || '',
      handle: contact.social || deal.social_handle || '',
    };
  });
}
function agrContactJson(contacts) {
  return JSON.stringify(contacts || []).replace(/</g, '\\u003c');
}
function agrPostedOn(value) {
  if (value == null || value === '') return 1;
  const last = Array.isArray(value) ? value[value.length - 1] : value;
  return String(last) === '1' ? 1 : 0;
}
function agrSendStepperHtml() {
  return `<ol class="agr-stepper" aria-label="Send workflow">
      <li class="current"><span>1</span> Add recipients</li>
      <li><span>2</span> Review document</li>
      <li><span>3</span> Submit for approval</li>
      <li><span>4</span> Send document</li>
    </ol>`;
}
function agrSendButtonHtml() {
  return `<section class="agr-block agr-send-action"><h2>Send</h2><div class="agr-block-body"><button class="agr-btn agr-send-btn" type="submit" data-agr-send>Send agreement</button></div></section>`;
}
function agrSendExtrasHtml() {
  return `<section class="wide agr-block" aria-labelledby="agr-vars-title">
      <h2 id="agr-vars-title">Fill variables <span id="agr-var-count" class="agr-var">0</span></h2>
      <div class="agr-block-body agr-form">
      <p class="wide">Tokens such as [Customer.FirstName], [Customer.Company], [Customer.Email], and [Sender.FirstName] fill from this form. Unfilled tokens stay blank in the signed PDF.</p>
      <label class="wide"><span>Search variables</span><input id="agr-var-search" type="search"></label>
      <label><span>Custom variable name</span><input name="custom_var_name" maxlength="40"></label>
      <label><span>Custom variable value</span><input name="custom_var_value" maxlength="160"></label>
      </div>
    </section>
    <section class="wide agr-block" aria-labelledby="agr-delivery-title">
      <h2 id="agr-delivery-title">Delivery settings</h2>
      <div class="agr-block-body agr-form">
      <label class="wide"><span>Email subject</span><input name="email_subject" maxlength="180" placeholder="Please review and sign your SouthBridge Media website plan"></label>
      <label class="wide"><span>Email message</span><textarea name="email_message" rows="4" maxlength="2000"></textarea></label>
      <input type="hidden" name="allow_download" value="0"><label class="agr-check"><input type="checkbox" name="allow_download" value="1" checked> <span>Allow downloading</span></label>
      <input type="hidden" name="email_pdf_on_complete" value="0"><label class="agr-check"><input type="checkbox" name="email_pdf_on_complete" value="1" checked> <span>Email a PDF on completion to all parties</span></label>
      <label><span>Expiration date</span><input type="date" name="expiration_date"></label>
      </div>
    </section>`;
}
function agrSendFieldsHtml(requirePlan, contacts) {
  const planReq = requirePlan ? ' data-agr-required="1" required' : '';
  const opts = (contacts || []).map((c) => `<option value="${Number(c.id)}">${agrEsc(c.name || '')}${c.company ? ', ' + agrEsc(c.company) : ''}${c.email ? ', ' + agrEsc(c.email) : ''}</option>`).join('');
  return `<section class="wide agr-block" aria-labelledby="agr-recip-title">
    <h2 id="agr-recip-title">Recipients</h2>
    <div class="agr-block-body agr-form">
    <label class="wide"><span>Existing customer</span><select name="contact_id" data-agr-contact><option value="">Create a new customer</option>${opts}</select></label>
    <script type="application/json" data-agr-contacts>${agrContactJson(contacts)}</script>
    <label class="wide"><span>Agreement</span><select name="plan_key" required data-agr-kind>${agrKindOptions()}</select></label>
    <div class="agr-fields" data-agr-fields="plan">
      <label><span>Customer name</span><input name="customer_name" maxlength="160" autocomplete="name"${planReq}></label>
      <label><span>Email</span><input type="email" name="customer_email" maxlength="200" autocomplete="email"${planReq}></label>
      <label class="wide"><span>Business</span><input name="business_name" maxlength="160" autocomplete="organization"></label>
    </div>
    <div class="agr-fields" data-agr-fields="vendor" hidden>
      <label><span>Creator legal name</span><input name="creator_name" maxlength="160" autocomplete="name" data-agr-required="1"></label>
      <label><span>Company / Social Media Brand name</span><input name="brand_name" maxlength="160" autocomplete="organization" data-agr-required="1"></label>
      <label><span>Social handle</span><input name="social_handle" maxlength="80" placeholder="@handle" data-agr-required="1"></label>
      <label><span>Email</span><input type="email" name="creator_email" maxlength="200" autocomplete="email" data-agr-required="1"></label>
      <label class="wide"><span>Phone</span><input type="tel" name="creator_phone" maxlength="40" autocomplete="tel" data-agr-required="1"></label>
    </div>
    </div>
    </section>`;
}

async function agrStoreFile(env, key, bytes, contentType) {
  if (env.AGREEMENTS && typeof env.AGREEMENTS.put === 'function') {
    await env.AGREEMENTS.put(key, bytes, { httpMetadata: { contentType } });
    return key;
  }
  await env.DB.prepare('INSERT OR REPLACE INTO agreement_files (key, content_type, body, created_at) VALUES (?, ?, ?, ?)').bind(key, contentType, bytes, agrNow()).run();
  return key;
}
async function agrLoadFile(env, key) {
  if (env.AGREEMENTS && typeof env.AGREEMENTS.get === 'function') {
    const obj = await env.AGREEMENTS.get(key);
    if (obj) return { body: await obj.arrayBuffer(), contentType: (obj.httpMetadata && obj.httpMetadata.contentType) || 'application/pdf' };
  }
  const row = await env.DB.prepare('SELECT content_type, body FROM agreement_files WHERE key = ?').bind(key).first();
  if (!row) return null;
  return { body: row.body, contentType: row.content_type };
}

function agrPdfSafe(s) {
  let out = '';
  for (const ch of String(s || '')) {
    const cp = ch.codePointAt(0);
    if (ch === '\u2713' || ch === '\u2714' || ch === '\u2611') out += '[x]';
    else if (ch === '\u2717' || ch === '\u2718') out += 'x';
    else if (cp === 0x09 || cp === 0x0A || cp === 0x0D || cp === 0xA0) out += ' ';
    else if (cp >= 0x20 && cp <= 0x7E) out += ch;
    else if (cp >= 0xA0 && cp <= 0xFF) out += ch;
    else if ('\u20AC\u201A\u0192\u201E\u2026\u2020\u2021\u02C6\u2030\u0160\u2039\u0152\u017D\u2018\u2019\u201C\u201D\u2022\u2013\u2014\u02DC\u2122\u0161\u203A\u0153\u017E\u0178'.includes(ch)) out += ch;
    else out += '?';
  }
  return out;
}
function agrPdfEt(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
}
function agrPdfPngBytes(dataUrl) {
  if (!agrPngOk(dataUrl)) return null;
  return agrUnb64Bytes(String(dataUrl).slice('data:image/png;base64,'.length));
}
function agrPdfSourceLines(text) {
  const raw = String(text || '').replace(/\r/g, '').split('\n');
  const kept = [];
  for (const line of raw) {
    const trim = line.trim();
    if (/^Page \d+ of \d+$/.test(trim)) continue;
    if (/^(Creator|Client) initials:/.test(trim)) continue;
    if (/^SouthBridge initials:/.test(trim)) continue;
    kept.push(line.replace(/\s+$/g, ''));
  }
  const joined = [];
  for (const line of kept) {
    const prev = joined.length ? joined[joined.length - 1] : '';
    if (prev && line && !/[.:;!?]"?$/.test(prev.trim()) && /^[a-z(]/.test(line.trim()) && !/^\d+\./.test(line.trim())) {
      joined[joined.length - 1] = prev.replace(/\s+$/g, '') + ' ' + line.trim();
    } else joined.push(line);
  }
  return joined;
}
function agrPdfIsSignStart(line, vendor) {
  const t = line.trim();
  if (vendor) return t === 'Signed as of the Effective Date.' || t === 'SOUTHBRIDGE MEDIA, LLC' || t === 'CREATOR';
  return t.startsWith('Client:') || t.startsWith('Client signature:') || t.startsWith('Client initials:') || t === 'SouthBridge Media LLC, Authorized Representative';
}
function agrPdfParagraphs(text, vendor) {
  const lines = agrPdfSourceLines(text);
  const paras = [];
  let buf = [];
  const flush = () => {
    const body = buf.join(' ').replace(/\s+/g, ' ').trim();
    buf = [];
    if (body) paras.push(body);
  };
  for (const line of lines) {
    if (agrPdfIsSignStart(line, vendor)) {
      flush();
      paras.push('@@SIGNS@@');
      break;
    }
    if (!line.trim()) { flush(); continue; }
    if (/^##\s+/.test(line.trim()) || /^\d+\.\s+/.test(line.trim()) || /^\d+\.\d+\s+/.test(line.trim()) || /^(SOUTHBRIDGE MEDIA|VENDOR CREATOR AGREEMENT|Website Services Agreement|Non-Exclusive Representation)$/.test(line.trim())) {
      flush();
      paras.push(line.trim().replace(/^##\s+/, ''));
      continue;
    }
    buf.push(line.trim());
  }
  flush();
  return paras;
}
function agrPdfRuns(text, boldAll) {
  const safe = agrPdfSafe(text);
  if (boldAll) return [{ text: safe, bold: true }];
  const runs = [];
  const re = /"[^"]{1,80}"/g;
  let last = 0;
  let m;
  while ((m = re.exec(safe))) {
    if (m.index > last) runs.push({ text: safe.slice(last, m.index), bold: false });
    runs.push({ text: m[0], bold: true });
    last = m.index + m[0].length;
  }
  if (last < safe.length) runs.push({ text: safe.slice(last), bold: false });
  return runs.length ? runs : [{ text: safe, bold: false }];
}
function agrPdfWrapRuns(runs, font, bold, size, width) {
  const words = [];
  for (const run of runs) {
    const parts = run.text.split(/(\s+)/);
    for (const part of parts) if (part) words.push({ text: part, bold: run.bold });
  }
  const lines = [];
  let line = [];
  let used = 0;
  const widthOf = (word) => (word.bold ? bold : font).widthOfTextAtSize(word.text, size);
  for (const word of words) {
    const w = widthOf(word);
    if (line.length && used + w > width && word.text.trim()) {
      lines.push(line);
      line = [];
      used = 0;
      if (!word.text.trim()) continue;
    }
    line.push(word);
    used += w;
  }
  if (line.length) lines.push(line);
  return lines;
}
async function agrBuildPdf(deal, plan) {
  const vendor = agrIsVendor(deal);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pageW = 612;
  const pageH = 792;
  const left = 58;
  const right = 58;
  const top = 56;
  const bottom = 62;
  const contentW = pageW - left - right;
  const ink = rgb(0.08, 0.08, 0.07);
  const rule = rgb(0.15, 0.15, 0.14);
  const pages = [];
  let page = null;
  let y = 0;
  const embedded = {};
  async function png(dataUrl) {
    if (!dataUrl || embedded[dataUrl]) return embedded[dataUrl] || null;
    const bytes = agrPdfPngBytes(dataUrl);
    if (!bytes) return null;
    try { embedded[dataUrl] = await doc.embedPng(bytes); } catch (_) { embedded[dataUrl] = null; }
    return embedded[dataUrl];
  }
  function addPage() {
    page = doc.addPage([pageW, pageH]);
    pages.push(page);
    y = pageH - top;
  }
  function need(h) {
    if (!page || y - h < bottom) addPage();
  }
  function drawRuns(runs, x, size, maxW) {
    const lines = agrPdfWrapRuns(runs, font, bold, size, maxW);
    for (const line of lines) {
      need(size + 4);
      let cx = x;
      for (const word of line) {
        const f = word.bold ? bold : font;
        page.drawText(word.text, { x: cx, y, size, font: f, color: ink });
        cx += f.widthOfTextAtSize(word.text, size);
      }
      y -= size + 3;
    }
  }
  addPage();
  const paras = agrPdfParagraphs(deal.rendered_html || '', vendor);
  let titleDone = false;
  for (const para of paras) {
    if (para === '@@SIGNS@@') break;
    const section = /^(\d+)\.\s+(.+)$/.exec(para);
    const sub = /^(\d+\.\d+)\s+(.+)$/.exec(para);
    const heading = !titleDone || /^(SOUTHBRIDGE MEDIA|VENDOR CREATOR AGREEMENT|Website Services Agreement|Non-Exclusive Representation)$/.test(para) || (section && !sub && para.length < 80);
    if (!titleDone && heading) {
      need(22);
      const label = agrPdfSafe(para);
      const size = para === 'VENDOR CREATOR AGREEMENT' || para === 'Website Services Agreement' ? 16 : 12;
      const w = bold.widthOfTextAtSize(label, size);
      page.drawText(label, { x: Math.max(left, (pageW - w) / 2), y, size, font: bold, color: ink });
      y -= size + 6;
      if (para === 'VENDOR CREATOR AGREEMENT' || para === 'Website Services Agreement' || para === 'Non-Exclusive Representation') {
        if (para !== 'Non-Exclusive Representation' && vendor && para === 'VENDOR CREATOR AGREEMENT') { /* subtitle follows */ }
      }
      if (para === 'Website Services Agreement' || para === 'Non-Exclusive Representation') {
        page.drawLine({ start: { x: left, y: y + 2 }, end: { x: pageW - right, y: y + 2 }, thickness: 0.6, color: rule });
        y -= 12;
        titleDone = true;
      }
      continue;
    }
    titleDone = true;
    if (section && !sub && para.length < 90) {
      y -= 8;
      need(20);
      page.drawText(agrPdfSafe(para), { x: left, y, size: 11.5, font: bold, color: ink });
      y -= 16;
      continue;
    }
    if (sub) {
      const num = sub[1];
      const rest = sub[2];
      const labelMatch = /^([A-Z][^.]{0,60}\.)\s*(.*)$/.exec(rest);
      const runs = [{ text: agrPdfSafe(num) + '  ', bold: true }];
      if (labelMatch) {
        runs.push({ text: agrPdfSafe(labelMatch[1]) + ' ', bold: true });
        runs.push(...agrPdfRuns(labelMatch[2], false));
      } else runs.push(...agrPdfRuns(rest, false));
      const hang = 28;
      const lines = agrPdfWrapRuns(runs, font, bold, 10, contentW - hang);
      y -= 3;
      lines.forEach((line, idx) => {
        need(14);
        let cx = idx === 0 ? left : left + hang;
        for (const word of line) {
          const f = word.bold ? bold : font;
          page.drawText(word.text, { x: cx, y, size: 10, font: f, color: ink });
          cx += f.widthOfTextAtSize(word.text, 10);
        }
        y -= 13;
      });
      y -= 4;
      continue;
    }
    drawRuns(agrPdfRuns(para, false), left, 10, contentW);
    y -= 6;
  }

  const signs = deal._signs || {};
  const blocks = vendor ? [
    { heading: 'CREATOR', name: deal.signer_name || deal.customer_name || '', title: 'Creator', date: deal.signed_at, image: deal.signature_png },
    { heading: 'SOUTHBRIDGE MEDIA, LLC', name: (signs.matt && signs.matt.signer_name) || 'Matthew Morrow', title: 'Member', date: signs.matt && signs.matt.signed_at, image: signs.matt && signs.matt.signature_png, by: 'Matthew Morrow, Member' },
    { heading: 'SOUTHBRIDGE MEDIA, LLC', name: (signs.adam && signs.adam.signer_name) || 'Adam Vanderloop', title: 'Member', date: signs.adam && signs.adam.signed_at, image: signs.adam && signs.adam.signature_png, by: 'Adam Vanderloop, Member' },
  ] : [
    { heading: 'CLIENT', name: deal.signer_name || deal.customer_name || '', title: 'Client', date: deal.signed_at, image: deal.signature_png },
    { heading: 'SOUTHBRIDGE MEDIA, LLC', name: '', title: 'Authorized Representative', date: '', image: '' },
  ];
  y -= 8;
  if (!vendor) {
    const summary = [
      'Client: ' + (deal.customer_name || ''),
      'Business: ' + (deal.business_name || ''),
      'Plan: ' + ((plan && plan.name) || ''),
      'Setup: ' + agrMoney(deal.setup_cents),
      'Monthly: ' + agrMoney(deal.monthly_cents) + ' per month',
    ];
    for (const line of summary) {
      need(14);
      page.drawText(agrPdfSafe(line), { x: left, y, size: 10, font, color: ink });
      y -= 13;
    }
    y -= 6;
  }
  need(28);
  page.drawText('Signed as of the Effective Date.', { x: left, y, size: 10, font: bold, color: ink });
  y -= 18;
  for (const block of blocks) {
    need(92);
    page.drawText(agrPdfSafe(block.heading), { x: left, y, size: 10, font: bold, color: ink });
    y -= 14;
    if (block.by) {
      page.drawText(agrPdfSafe('By: ' + block.by), { x: left, y, size: 10, font, color: ink });
      y -= 8;
    }
    const img = await png(block.image);
    const lineY = y - 28;
    if (img) {
      const maxW = 180;
      const maxH = 32;
      const scale = Math.min(maxW / img.width, maxH / img.height, 1);
      const w = Math.max(40, img.width * scale);
      const h = Math.max(16, img.height * scale);
      page.drawImage(img, { x: left, y: lineY + 2, width: w, height: h });
    }
    page.drawLine({ start: { x: left, y: lineY }, end: { x: left + 240, y: lineY }, thickness: 0.8, color: rule });
    y = lineY - 14;
    page.drawText(agrPdfSafe('Name: ' + (block.name || '______________________________')), { x: left, y, size: 9.5, font, color: ink });
    y -= 12;
    page.drawText(agrPdfSafe('Title: ' + block.title), { x: left, y, size: 9.5, font, color: ink });
    y -= 12;
    page.drawText(agrPdfSafe('Date: ' + (block.date ? agrSignDate(block.date) : '______________')), { x: left, y, size: 9.5, font, color: ink });
    y -= 18;
  }
  if (vendor) {
    const details = [
      'Company / Social Media Brand: ' + (deal.business_name || '') + ' (' + agrHandle(deal.social_handle) + ')',
      'Email: ' + (deal.customer_email || ''),
      'Phone: ' + (deal.customer_phone || ''),
    ];
    for (const line of details) {
      need(14);
      page.drawText(agrPdfSafe(line), { x: left, y, size: 9.5, font, color: ink });
      y -= 12;
    }
  }

  addPage();
  page.drawText('Certificate of completion', { x: left, y, size: 14, font: bold, color: ink });
  y -= 20;
  const cert = [
    'SouthBridge Media',
    'Deal: ' + (deal.public_id || ''),
    'Signer name: ' + (deal.signer_name || ''),
    'Signer email: ' + (deal.signer_email || deal.customer_email || ''),
    'Signed at: ' + agrPdfEt(deal.signed_at),
    vendor ? 'Matthew Morrow signed at: ' + agrPdfEt(signs.matt && signs.matt.signed_at) : '',
    vendor ? 'Adam Vanderloop signed at: ' + agrPdfEt(signs.adam && signs.adam.signed_at) : '',
    vendor ? 'Effective Date: ' + agrPdfEt(deal._effective || deal.signed_at) : '',
    'IP address: ' + (deal.signer_ip || ''),
    'User agent: ' + (deal.signer_ua || ''),
    'Consent: ' + (deal.consent_text || ''),
    'Consent recorded at: ' + agrPdfEt(deal.consent_at),
    'SHA-256 of frozen agreement: ' + (deal.rendered_sha256 || ''),
    vendor ? 'Agreement: Vendor Creator Agreement' : 'Plan: ' + ((plan && plan.name) || ''),
    vendor ? 'This Vendor Creator Agreement has no website plan payment.' : 'All sales are final. Commission is paid when the money is received.',
  ].filter(Boolean);
  for (const line of cert) {
    drawRuns([{ text: agrPdfSafe(line), bold: false }], left, 9.5, contentW);
    y -= 3;
  }

  const total = pages.length;
  const creatorInit = agrInitialsMap(deal)['1'] && agrInitialsMap(deal)['1'].value ? agrInitialsMap(deal)['1'].value : '';
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const pageNo = 'Page ' + (i + 1) + ' of ' + total;
    const nw = font.widthOfTextAtSize(pageNo, 8);
    p.drawText(pageNo, { x: (pageW - nw) / 2, y: 28, size: 8, font, color: ink });
    p.drawLine({ start: { x: left, y: 42 }, end: { x: pageW - right, y: 42 }, thickness: 0.4, color: rule });
    if (vendor) {
      const creatorMark = agrInitialValue(deal, String(Math.min(i + 1, 3)));
      const mattMark = agrCounterInitial(deal, 'matt', String(Math.min(i + 1, 3)));
      const adamMark = agrCounterInitial(deal, 'adam', String(Math.min(i + 1, 3)));
      p.drawText('Creator initials:', { x: left, y: 28, size: 8, font, color: ink });
      const creatorImg = await png(deal.initials_png);
      if (creatorImg && creatorMark !== '______') p.drawImage(creatorImg, { x: left + 68, y: 24, width: 26, height: 13 });
      else p.drawText(agrPdfSafe(creatorMark === '______' ? '' : creatorMark), { x: left + 68, y: 28, size: 8, font, color: ink });
      let sx = pageW - right;
      const adamImg = await png(signs.adam && signs.adam.initials_png);
      const mattImg = await png(signs.matt && signs.matt.initials_png);
      const adamLabel = 'Adam';
      const mattLabel = 'Matt';
      if (adamImg && adamMark !== '______') { sx -= 26; p.drawImage(adamImg, { x: sx, y: 24, width: 26, height: 13 }); sx -= 4; }
      else { const t = agrPdfSafe(adamMark === '______' ? '' : adamMark); sx -= font.widthOfTextAtSize(t, 8); p.drawText(t, { x: sx, y: 28, size: 8, font, color: ink }); sx -= 4; }
      sx -= font.widthOfTextAtSize(adamLabel, 8); p.drawText(adamLabel, { x: sx, y: 28, size: 8, font, color: ink }); sx -= 10;
      if (mattImg && mattMark !== '______') { sx -= 26; p.drawImage(mattImg, { x: sx, y: 24, width: 26, height: 13 }); sx -= 4; }
      else { const t = agrPdfSafe(mattMark === '______' ? '' : mattMark); sx -= font.widthOfTextAtSize(t, 8); p.drawText(t, { x: sx, y: 28, size: 8, font, color: ink }); sx -= 4; }
      sx -= font.widthOfTextAtSize(mattLabel, 8); p.drawText(mattLabel, { x: sx, y: 28, size: 8, font, color: ink }); sx -= 6;
      const sb = 'SouthBridge initials:';
      sx -= font.widthOfTextAtSize(sb, 8); p.drawText(sb, { x: sx, y: 28, size: 8, font, color: ink });
    } else {
      p.drawText('Client initials:', { x: left, y: 28, size: 8, font, color: ink });
      const mark = agrInitialValue(deal, '1');
      const initImg = await png(deal.initials_png);
      if (initImg && mark !== '______') p.drawImage(initImg, { x: left + 62, y: 24, width: 26, height: 13 });
      else p.drawText(agrPdfSafe(mark === '______' ? '' : mark), { x: left + 62, y: 28, size: 8, font, color: ink });
    }
  }
  return doc.save({ useObjectStreams: false });
}

function agrB64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}

function agrMailError(err) {
  const code = err && err.code ? String(err.code) + ' ' : '';
  return (code + String((err && err.message) || err || 'send failed')).slice(0, 400);
}

function agrMailMessage(to, subject, text, pdfBytes, filename) {
  const msg = {
    from: { email: AGR_FROM, name: AGR_FROM_NAME },
    to,
    subject,
    text,
  };
  if (pdfBytes) {
    msg.attachments = [{ filename: filename || 'agreement.pdf', content: agrB64(pdfBytes), type: 'application/pdf', disposition: 'attachment' }];
  }
  return msg;
}

function agrBindingAttachmentBytes(content) {
  if (content instanceof Uint8Array) return content;
  if (content instanceof ArrayBuffer) return new Uint8Array(content);
  if (ArrayBuffer.isView(content)) return new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
  return agrUnb64Bytes(content);
}
async function agrSendViaBinding(binding, msg) {
  const outbound = { ...msg };
  if (msg.attachments) {
    outbound.attachments = msg.attachments.map((a) => ({
      filename: a.filename,
      content: agrBindingAttachmentBytes(a.content),
      type: a.type,
      disposition: a.disposition,
    }));
  }
  const result = await binding.send(outbound);
  return { ok: true, id: result && result.messageId, via: 'binding' };
}

async function agrSendViaResend(env, msg) {
  const key = String(env.RESEND_API_KEY || '').trim();
  if (!key) return null;
  const payload = {
    from: AGR_FROM_NAME + ' <' + AGR_FROM + '>',
    to: [msg.to],
    subject: msg.subject,
    text: msg.text,
  };
  if (msg.attachments) payload.attachments = msg.attachments.map((a) => ({ filename: a.filename, content: a.content }));
  const fetchFn = env.MAIL_FETCH || fetch;
  const res = await fetchFn('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: 'Resend ' + res.status + ' ' + String(json.message || json.error || 'send failed').slice(0, 200) };
  return { ok: true, id: json.id, via: 'resend' };
}

async function agrSendViaPostmark(env, msg) {
  const key = String(env.POSTMARK_SERVER_TOKEN || '').trim();
  if (!key) return null;
  const payload = {
    From: AGR_FROM_NAME + ' <' + AGR_FROM + '>',
    To: msg.to,
    Subject: msg.subject,
    TextBody: msg.text,
    MessageStream: 'outbound',
  };
  if (msg.attachments) {
    payload.Attachments = msg.attachments.map((a) => ({ Name: a.filename, Content: a.content, ContentType: a.type || 'application/pdf' }));
  }
  const fetchFn = env.MAIL_FETCH || fetch;
  const res = await fetchFn('https://api.postmarkapp.com/email', {
    method: 'POST',
    headers: { 'X-Postmark-Server-Token': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || Number(json.ErrorCode || 0) !== 0) return { ok: false, error: 'Postmark ' + res.status + ' ' + String(json.Message || 'send failed').slice(0, 200) };
  return { ok: true, id: json.MessageID, via: 'postmark' };
}

async function agrSendEmail(env, to, subject, text, pdfBytes, filename) {
  try {
    return await agrSendEmailInner(env, to, subject, text, pdfBytes, filename);
  } catch (err) {
    const error = agrMailError(err);
    console.error('agreement email failed', to, error);
    return { ok: false, error };
  }
}
async function agrSendEmailInner(env, to, subject, text, pdfBytes, filename) {
  const msg = agrMailMessage(to, subject, text, pdfBytes, filename);
  const errors = [];
  const bindings = [];
  if (env.EMAIL_SEND && typeof env.EMAIL_SEND.send === 'function') bindings.push(['EMAIL_SEND', env.EMAIL_SEND]);
  if (env.EMAIL && typeof env.EMAIL.send === 'function') bindings.push(['EMAIL', env.EMAIL]);
  for (const [name, binding] of bindings) {
    try {
      const sent = await agrSendViaBinding(binding, msg);
      return sent;
    } catch (err) {
      const detail = name + ': ' + agrMailError(err);
      errors.push(detail);
      console.error('agreement email failed', to, detail);
    }
  }
  try {
    const resend = await agrSendViaResend(env, msg);
    if (resend && resend.ok) return resend;
    if (resend && !resend.ok) {
      errors.push(resend.error);
      console.error('agreement email failed', to, resend.error);
    }
  } catch (err) {
    const detail = 'Resend: ' + agrMailError(err);
    errors.push(detail);
    console.error('agreement email failed', to, detail);
  }
  try {
    const postmark = await agrSendViaPostmark(env, msg);
    if (postmark && postmark.ok) return postmark;
    if (postmark && !postmark.ok) {
      errors.push(postmark.error);
      console.error('agreement email failed', to, postmark.error);
    }
  } catch (err) {
    const detail = 'Postmark: ' + agrMailError(err);
    errors.push(detail);
    console.error('agreement email failed', to, detail);
  }
  const error = errors.length ? errors.join('; ') : 'No customer mail path is configured.';
  if (!errors.length) console.error('agreement email failed', to, error);
  return { ok: false, error };
}

async function agrMailKey(env) {
  const secret = String(env.SESSION_SECRET || '');
  if (!secret) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
function agrB64Bytes(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}
function agrUnb64Bytes(s) {
  const bin = atob(String(s || ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function agrSealToken(env, token) {
  const key = await agrMailKey(env);
  if (!key || !token) return '';
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token));
  return agrB64Bytes(iv) + '.' + agrB64Bytes(ct);
}
async function agrOpenToken(env, packed) {
  const key = await agrMailKey(env);
  const parts = String(packed || '').split('.');
  if (!key || parts.length !== 2) return '';
  try {
    const iv = agrUnb64Bytes(parts[0]);
    const ct = agrUnb64Bytes(parts[1]);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return new TextDecoder().decode(plain);
  } catch (_) {
    return '';
  }
}
async function agrDealSignLink(env, deal, origin) {
  if (!deal || deal.status === 'void') return '';
  const token = await agrOpenToken(env, deal.sign_token_enc);
  if (!token) return '';
  return String(origin || '').replace(/\/$/, '') + '/agreement/' + token;
}
function agrCopyLinkHtml(id, link, label) {
  if (!link) return '';
  const inputId = 'sign-link-' + id;
  const name = label || 'Signing link';
  return `<div class="agr-copy"><input id="${inputId}" readonly value="${agrEsc(link)}" aria-label="${agrEsc(name)}"><button class="agr-btn sec" type="button" data-copy="${inputId}" aria-label="Copy ${agrEsc(name)}">Copy</button></div>`;
}
async function agrCountersignRows(env, dealId) {
  return (await env.DB.prepare('SELECT * FROM agreement_countersigns WHERE deal_id = ? ORDER BY id ASC').bind(dealId).all()).results || [];
}
async function agrAttachSigns(env, deal) {
  if (!deal || !agrIsVendor(deal)) return deal;
  const rows = await agrCountersignRows(env, deal.id);
  const signs = {};
  for (const row of rows) signs[row.role] = row;
  deal._signs = signs;
  return deal;
}
async function agrAttachSignsList(env, deals) {
  for (const deal of deals || []) await agrAttachSigns(env, deal);
  return deals;
}
async function agrCountersignLink(env, row, origin) {
  if (!row || row.signed_at) return '';
  const token = await agrOpenToken(env, row.sign_token_enc);
  if (!token) return '';
  return String(origin || '').replace(/\/$/, '') + '/agreement/' + token;
}
async function agrEnsureCountersigns(env, deal) {
  if (!deal || !agrIsVendor(deal) || deal.status === 'void') return;
  const ttlH = Number(await agrSetting(env, 'sign_ttl_hours', '336')) || 336;
  const exp = deal.token_expires_at || new Date(Date.now() + ttlH * 3600 * 1000).toISOString();
  for (const person of AGR_COUNTERSIGNERS) {
    const existing = await env.DB.prepare('SELECT id FROM agreement_countersigns WHERE deal_id = ? AND role = ?').bind(deal.id, person.role).first();
    if (existing) continue;
    const token = agrToken();
    const tokenHash = await agrSha256(token);
    const tokenEnc = await agrSealToken(env, token);
    await env.DB.prepare('INSERT INTO agreement_countersigns (deal_id, role, name, email, token_hash, token_expires_at, sign_token_enc, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(deal.id, person.role, person.name, person.email, tokenHash, exp, tokenEnc, agrNow()).run();
  }
  await agrAttachSigns(env, deal);
  if (deal.status === 'signed' && !agrVendorComplete(deal)) {
    await env.DB.prepare(`UPDATE agreement_deals SET status = 'viewed', rendered_html = NULL, rendered_sha256 = NULL, pdf_key = NULL, updated_at = ? WHERE id = ?`).bind(agrNow(), deal.id).run();
    deal.status = 'viewed';
    deal.rendered_html = null;
    deal.rendered_sha256 = null;
    deal.pdf_key = null;
  }
}
async function agrSendCountersignMail(env, deal, origin) {
  await agrEnsureCountersigns(env, deal);
  const rows = await agrCountersignRows(env, deal.id);
  for (const row of rows) {
    if (row.signed_at) continue;
    const link = await agrCountersignLink(env, row, origin);
    if (!link) continue;
    let mail = { ok: false, error: 'Countersign email failed.' };
    try {
      mail = await agrSendEmail(env, row.email, 'Please Sign a SouthBridge Media Vendor Creator Agreement', 'Hello ' + row.name + ',\n\nA Vendor Creator Agreement for ' + deal.business_name + ' needs your signature as ' + row.name + ', Member.\n\nReview and sign here:\n' + link + '\n\nThis link expires on ' + row.token_expires_at + ' UTC.\n\nSouthBridge Media');
    } catch (err) {
      mail = { ok: false, error: agrMailError(err) };
      console.error('agreement email failed', row.email, mail.error);
    }
    try {
      if (!mail.ok) await agrEvent(env, deal.id, 'email_failed', row.name + ' countersign email failed: ' + mail.error, row.email);
      else await agrEvent(env, deal.id, 'countersign_sent', 'Countersign link sent to ' + row.email + '.', row.email);
    } catch (err) {
      console.error('agreement email log failed', row.email, agrMailError(err));
    }
  }
}
async function agrFinalizeVendor(env, deal, plan) {
  await agrAttachSigns(env, deal);
  if (!agrVendorComplete(deal) || deal.rendered_sha256) return deal;
  const tpl = await agrTemplate(env, deal);
  const rendered = agrFill(tpl.body, deal, plan);
  const sha = await agrSha256(rendered);
  const dates = [deal.signed_at, deal._signs.matt.signed_at, deal._signs.adam.signed_at].sort();
  const effective = dates[dates.length - 1];
  await env.DB.prepare(`UPDATE agreement_deals SET status = 'signed', rendered_html = ?, rendered_sha256 = ?, updated_at = ? WHERE id = ? AND rendered_sha256 IS NULL`)
    .bind(rendered, sha, agrNow(), deal.id).run();
  const frozen = await agrDealById(env, deal.id);
  if (!frozen || frozen.rendered_sha256 !== sha) return frozen;
  await agrAttachSigns(env, frozen);
  frozen._effective = effective;
  const pdfBytes = frozen.doc_snapshot_json ? await agrStampPdf(env, frozen, plan) : await agrBuildPdf(frozen, plan);
  const key = 'agreements/' + frozen.public_id + '.pdf';
  await agrStoreFile(env, key, pdfBytes, 'application/pdf');
  await env.DB.prepare('UPDATE agreement_deals SET pdf_key = ? WHERE id = ?').bind(key, deal.id).run();
  await agrEvent(env, deal.id, 'signed', 'Fully executed. Hash ' + sha + '. Effective Date ' + effective + '.', 'system');
  const mailText = 'Attached is the fully executed SouthBridge Media Vendor Creator Agreement for ' + frozen.business_name + '.\nSHA-256: ' + sha + '\nEffective Date (UTC): ' + effective + '\n';
  const customerMail = await agrSendEmail(env, frozen.customer_email, 'Your signed SouthBridge Media agreement', mailText, pdfBytes, 'southbridge-agreement.pdf');
  if (!customerMail.ok) await agrEvent(env, deal.id, 'email_failed', 'Signed copy to customer failed: ' + customerMail.error, frozen.customer_email);
  const ownerMail = await agrSendEmail(env, AGR_OWNER, 'Signed Vendor Creator Agreement: ' + frozen.business_name, mailText, pdfBytes, 'southbridge-agreement.pdf');
  if (!ownerMail.ok) await agrEvent(env, deal.id, 'email_failed', 'Signed copy to owner failed: ' + ownerMail.error, AGR_OWNER);
  const adamMail = await agrSendEmail(env, 'adam@sbridgemedia.com', 'Signed Vendor Creator Agreement: ' + frozen.business_name, mailText, pdfBytes, 'southbridge-agreement.pdf');
  if (!adamMail.ok) await agrEvent(env, deal.id, 'email_failed', 'Signed copy to Adam Vanderloop failed: ' + adamMail.error, 'adam@sbridgemedia.com');
  return frozen;
}
async function agrCounterLinksHtml(env, deal, origin) {
  if (!agrIsVendor(deal) || deal.status === 'void') return '';
  await agrEnsureCountersigns(env, deal);
  const rows = await agrCountersignRows(env, deal.id);
  const bits = [];
  for (const row of rows) {
    const label = row.role === 'matt' ? 'Matt' : 'Adam';
    if (row.signed_at) {
      bits.push(`<p>${agrEsc(label)} signed.</p>`);
      continue;
    }
    const link = await agrCountersignLink(env, row, origin);
    bits.push(`<p>${agrEsc(label)} signing link</p>${link ? agrCopyLinkHtml(label + '-' + deal.id, link, label + ' signing link') : '<p class="agr-lead">The signing link is not stored. Send the agreement again to issue one.</p>'}`);
  }
  return bits.join('');
}
async function agrSignLinksHtml(env, deals, origin, countersignLinks) {
  const open = (deals || []).filter((d) => d.status !== 'void');
  if (!open.length) return '';
  const rows = [];
  for (const deal of open) {
    await agrAttachSigns(env, deal);
    const link = await agrDealSignLink(env, deal, origin);
    const body = link
      ? agrCopyLinkHtml(deal.id, link)
      : `<form method="post" action="/admin/deals/${deal.id}/relink"><button class="agr-btn sec" type="submit">Issue a new signing link</button></form>`;
    const extra = countersignLinks ? await agrCounterLinksHtml(env, deal, origin) : (agrIsVendor(deal) ? `<p>${agrEsc(agrSigningLabel(deal))}</p>` : '');
    rows.push(`<div class="agr-linkrow"><p><a href="/admin/deals/${deal.id}">${agrEsc(deal.customer_name)}</a>, ${agrEsc(deal.customer_email)}</p>${agrIsVendor(deal) ? `<p>${agrEsc(agrSigningLabel(deal))}</p>` : ''}${body}${extra}</div>`);
  }
  return `<section class="agr-block"><h2>Signing links</h2><div class="agr-block-body"><p class="agr-lead">Copy a signing link if the customer email did not arrive. Issuing a new link replaces the old one.</p>${rows.join('')}</div></section>`;
}

function agrStripeReady(env) {
  return !!(String(env.STRIPE_SECRET_KEY || '').trim() && String(env.STRIPE_PUBLISHABLE_KEY || '').trim() && String(env.STRIPE_WEBHOOK_SECRET || '').trim());
}
function agrStripeLabel(env) {
  return agrStripeReady(env) ? 'Stripe connected' : 'Stripe not connected';
}
async function agrStripe(env, method, path, params) {
  const key = String(env.STRIPE_SECRET_KEY || '').trim();
  if (!key) return { ok: false, error: 'Stripe is not connected' };
  const headers = { authorization: 'Bearer ' + key };
  let url = 'https://api.stripe.com/v1' + path;
  let body;
  if (method === 'GET' && params) url += '?' + new URLSearchParams(params).toString();
  if (method !== 'GET' && params) {
    headers['content-type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(params).toString();
  }
  const fetchFn = typeof env.STRIPE_FETCH === 'function' ? env.STRIPE_FETCH : fetch;
  const res = await fetchFn(url, { method, headers, body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: (json.error && json.error.message) || 'Stripe request failed', json };
  return { ok: true, json };
}

async function agrEnsurePrice(env, lookup, name, cents, recurring) {
  const found = await agrStripe(env, 'GET', '/prices', { 'lookup_keys[]': lookup, limit: '1' });
  if (found.ok && found.json.data && found.json.data[0]) return found.json.data[0].id;
  const product = await agrStripe(env, 'POST', '/products', { name, 'metadata[sbm_lookup]': lookup });
  if (!product.ok) throw new Error(product.error);
  const priceBody = { product: product.json.id, currency: 'usd', unit_amount: String(cents), lookup_key: lookup, 'metadata[sbm_lookup]': lookup };
  if (recurring) priceBody['recurring[interval]'] = 'month';
  const price = await agrStripe(env, 'POST', '/prices', priceBody);
  if (!price.ok) throw new Error(price.error);
  return price.json.id;
}

async function agrCreateCheckout(env, deal, origin) {
  const plan = await agrPlan(env, deal.plan_key);
  const monthlyId = await agrEnsurePrice(env, plan.lookup_monthly, plan.name + ' monthly', deal.monthly_cents, true);
  const setupId = await agrEnsurePrice(env, plan.lookup_setup, plan.name + ' setup', deal.setup_cents, false);
  const session = await agrStripe(env, 'POST', '/checkout/sessions', {
    mode: 'subscription',
    success_url: origin + '/agreement/' + deal._token + '/paid',
    cancel_url: origin + '/agreement/' + deal._token + '/pay',
    customer_email: deal.customer_email,
    client_reference_id: String(deal.id),
    'metadata[deal_id]': String(deal.id),
    'metadata[kind]': 'website_plan',
    'subscription_data[metadata][deal_id]': String(deal.id),
    'line_items[0][price]': monthlyId,
    'line_items[0][quantity]': '1',
    'line_items[1][price]': setupId,
    'line_items[1][quantity]': '1',
  });
  if (!session.ok) throw new Error(session.error);
  await env.DB.prepare('UPDATE agreement_deals SET stripe_checkout_session_id = ?, stripe_customer_id = ?, updated_at = ? WHERE id = ?')
    .bind(session.json.id, session.json.customer || null, agrNow(), deal.id).run();
  return session.json.url;
}

async function agrCreateCommission(env, deal, invoiceId) {
  if (agrIsVendor(deal)) return null;
  const existing = await env.DB.prepare('SELECT id FROM agreement_commissions WHERE deal_id = ?').bind(deal.id).first();
  if (existing) return existing;
  const amount = Number(deal.commission_cents || 0);
  const now = agrNow();
  await env.DB.prepare('INSERT INTO agreement_commissions (deal_id, rep_email, amount_cents, status, owed_at, stripe_invoice_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(deal.id, deal.rep_email, amount, 'owed', now, invoiceId || null, now).run();
  await agrEvent(env, deal.id, 'commission', 'Commission ledger entry created for ' + agrMoney(amount) + '.', 'stripe');
  return env.DB.prepare('SELECT id FROM agreement_commissions WHERE deal_id = ?').bind(deal.id).first();
}

async function agrFindDealForStripe(env, obj) {
  const dealId = Number((obj.metadata && obj.metadata.deal_id) || obj.client_reference_id || 0);
  if (dealId) {
    const d = await agrDealById(env, dealId);
    if (d) return d;
  }
  if (obj.id && String(obj.object) === 'checkout.session') {
    return env.DB.prepare('SELECT * FROM agreement_deals WHERE stripe_checkout_session_id = ?').bind(obj.id).first();
  }
  const sub = typeof obj.subscription === 'string' ? obj.subscription : (obj.subscription && obj.subscription.id) || (obj.id && obj.object === 'subscription' ? obj.id : '');
  if (sub) return env.DB.prepare('SELECT * FROM agreement_deals WHERE stripe_subscription_id = ?').bind(sub).first();
  return null;
}

async function agreementsStripeEvent(env, event) {
  await agrEnsure(env);
  const type = event && event.type;
  const obj = event && event.data && event.data.object || {};
  if (event && event.id) {
    const seen = await env.DB.prepare('SELECT id FROM agreement_stripe_events WHERE id = ?').bind(event.id).first();
    if (seen) return { handled: true, duplicate: true };
  }
  const connect = await agrConnectWebhook(env, event);
  if (connect && connect.handled) {
    if (event && event.id) await env.DB.prepare('INSERT OR IGNORE INTO agreement_stripe_events (id, type, at) VALUES (?, ?, ?)').bind(event.id, type || '', agrNow()).run();
    return { handled: true };
  }
  let deal = null;
  if (type === 'checkout.session.completed') deal = await agrFindDealForStripe(env, obj);
  else if (type === 'invoice.paid' || type === 'invoice.payment_failed') deal = await agrFindDealForStripe(env, obj);
  if (!deal) return { handled: false };
  if (deal.status === 'void' || agrIsVendor(deal)) return { handled: true };
  const now = agrNow();
  if (type === 'checkout.session.completed') {
    const sub = typeof obj.subscription === 'string' ? obj.subscription : '';
    await env.DB.prepare('UPDATE agreement_deals SET status = CASE WHEN status IN (\'paid\', \'active\') THEN status ELSE \'paid\' END, stripe_subscription_id = COALESCE(?, stripe_subscription_id), stripe_customer_id = COALESCE(?, stripe_customer_id), paid_at = COALESCE(paid_at, ?), updated_at = ? WHERE id = ?')
      .bind(sub || null, obj.customer || null, now, now, deal.id).run();
    await agrEvent(env, deal.id, 'checkout', 'Stripe Checkout completed.', 'stripe');
  } else if (type === 'invoice.paid') {
    const first = !deal.paid_at;
    await env.DB.prepare('UPDATE agreement_deals SET status = \'active\', stripe_invoice_id = ?, stripe_subscription_id = COALESCE(?, stripe_subscription_id), paid_at = COALESCE(paid_at, ?), updated_at = ? WHERE id = ?')
      .bind(obj.id || null, typeof obj.subscription === 'string' ? obj.subscription : null, now, now, deal.id).run();
    await agrEvent(env, deal.id, 'invoice_paid', 'Invoice paid.', 'stripe');
    if (first || !(await env.DB.prepare('SELECT id FROM agreement_commissions WHERE deal_id = ?').bind(deal.id).first())) {
      const fresh = await agrDealById(env, deal.id);
      await agrCreateCommission(env, fresh, obj.id || null);
    }
  } else if (type === 'invoice.payment_failed') {
    await env.DB.prepare('UPDATE agreement_deals SET status = \'past_due\', updated_at = ? WHERE id = ? AND status != \'void\'').bind(now, deal.id).run();
    await agrEvent(env, deal.id, 'past_due', 'Invoice payment failed.', 'stripe');
  }
  if (event && event.id) await env.DB.prepare('INSERT OR IGNORE INTO agreement_stripe_events (id, type, at) VALUES (?, ?, ?)').bind(event.id, type || '', now).run();
  return { handled: true };
}

function agrPublicHeaders(nonce) {
  return {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex, nofollow',
    'x-frame-options': 'DENY',
    'referrer-policy': 'same-origin',
    'x-content-type-options': 'nosniff',
    'content-security-policy': `default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'nonce-${nonce}' 'self'; worker-src 'self' blob:; img-src 'self' data: blob:; form-action 'self' https://checkout.stripe.com; frame-ancestors 'none'; base-uri 'none'`,
  };
}
function agrPublicDoc(title, body, nonce) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${agrEsc(title)} | SouthBridge Media</title><style>${ADMIN_CSS}${AGR_CSS}</style></head><body class="agr-focus"><a class="agr-skip" href="#main">Skip to content</a>${body}<script nonce="${nonce}">${AGR_JS}</script></body></html>`;
}

function agrAdminShell(title, active, body, msg) {
  return adminPage(title, active, '<div class="agr-admin">' + body + '</div>', { msg: msg || '' });
}

async function agrListDeals(env, who, status, ownOnly) {
  await agrEnsure(env);
  const owner = agrIsOwner(who, env);
  let sql = 'SELECT * FROM agreement_deals';
  const args = [];
  const where = [];
  if (!owner || ownOnly) { where.push('rep_email = ?'); args.push(String(who.email || '').toLowerCase()); }
  if (status && AGR_STATUSES.includes(status)) { where.push('status = ?'); args.push(status); }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY id DESC LIMIT 300';
  return (await env.DB.prepare(sql).bind(...args).all()).results || [];
}

function agrStatusTabs(base, current) {
  const items = [['', 'All']].concat(AGR_STATUSES.map((s) => [s, AGR_STATUS_LABEL[s]]));
  return `<div class="tabs" role="navigation" aria-label="Deal status">${items.map(([k, l]) => `<a href="${base}${k ? '?status=' + k : ''}"${(current || '') === k ? ' class="on" aria-current="page"' : ''}>${agrEsc(l)}</a>`).join('')}</div>`;
}

async function agrCommissionMap(env, who, ownOnly) {
  await agrEnsure(env);
  let sql = 'SELECT * FROM agreement_commissions';
  const args = [];
  if (!agrIsOwner(who, env) || ownOnly) { sql += ' WHERE rep_email = ?'; args.push(String(who.email || '').toLowerCase()); }
  const rows = (await env.DB.prepare(sql).bind(...args).all()).results || [];
  const map = new Map();
  for (const row of rows) map.set(row.deal_id, row);
  return map;
}

function agrCommissionTotals(deals, commByDeal) {
  let paid = 0, owed = 0, pending = 0;
  for (const deal of deals || []) {
    if (deal.status === 'void' || agrIsVendor(deal)) continue;
    const comm = commByDeal.get(deal.id);
    const amount = comm ? Number(comm.amount_cents || 0) : Number(deal.commission_cents || 0);
    if (comm && comm.status === 'paid') paid += amount;
    else if (comm && comm.status === 'owed') owed += amount;
    else pending += amount;
  }
  return { paid, owed, pending };
}

function agrTotalsTable(totals) {
  return `<table class="agr-table agr-totals"><thead><tr><th>Paid</th><th>Owed</th><th>Pending</th></tr></thead><tbody><tr><td>${agrEsc(agrMoney(totals.paid))}</td><td>${agrEsc(agrMoney(totals.owed))}</td><td>${agrEsc(agrMoney(totals.pending))}</td></tr></tbody></table>`;
}

function agrRepDealTable(deals, commByDeal) {
  if (!deals.length) return `<p class="empty">No agreements sent yet.</p>`;
  return `<table class="agr-table agr-deals"><thead><tr><th>Customer</th><th>Plan</th><th>Signing</th><th>Payment</th><th>Commission</th><th>Commission status</th></tr></thead><tbody>${deals.map((d) => {
    const comm = commByDeal.get(d.id);
    const amount = agrIsVendor(d) ? 'N/A' : agrMoney(comm ? comm.amount_cents : d.commission_cents);
    return `<tr><td data-label="Customer"><a href="/admin/deals/${d.id}">${agrEsc(d.customer_name)}</a><br>${agrEsc(d.customer_email)}</td><td data-label="Plan">${agrEsc(agrTypeName(d))}</td><td data-label="Signing">${agrEsc(agrSigningLabel(d))}</td><td data-label="Payment">${agrEsc(agrPaymentLabel(d))}</td><td data-label="Commission">${agrEsc(amount)}</td><td data-label="Commission status">${agrEsc(agrCommissionLabel(d, comm))}</td></tr>`;
  }).join('')}</tbody></table>`;
}

async function agrOwnerRepSummaryHtml(env) {
  const deals = (await env.DB.prepare('SELECT * FROM agreement_deals').all()).results || [];
  const comms = (await env.DB.prepare('SELECT * FROM agreement_commissions').all()).results || [];
  const byDeal = new Map();
  for (const row of comms) byDeal.set(row.deal_id, row);
  const reps = new Map();
  for (const deal of deals) {
    if (agrIsVendor(deal)) continue;
    const email = String(deal.rep_email || '').toLowerCase();
    if (!reps.has(email)) reps.set(email, { email, deals: 0, pending: 0, owed: 0, paid: 0 });
    const row = reps.get(email);
    row.deals += 1;
    if (deal.status === 'void') continue;
    const comm = byDeal.get(deal.id);
    const amount = comm ? Number(comm.amount_cents || 0) : Number(deal.commission_cents || 0);
    if (comm && comm.status === 'paid') row.paid += amount;
    else if (comm && comm.status === 'owed') row.owed += amount;
    else row.pending += amount;
  }
  const list = [...reps.values()].sort((a, b) => a.email.localeCompare(b.email));
  if (!list.length) return `<section class="agr-block"><h2>Commission by Sales Representative</h2><div class="agr-block-body"><p class="empty">No Sales Representative commissions yet.</p></div></section>`;
  return `<section class="agr-block"><h2>Commission by Sales Representative</h2><div class="agr-block-body"><p class="agr-lead">Pending is waiting on customer payment. Owed is payable after the money is received. Paid is already marked paid.</p><table class="agr-table"><thead><tr><th>Sales Representative</th><th>Deals</th><th>Pending</th><th>Owed</th><th>Paid</th></tr></thead><tbody>${list.map((r) => `<tr><td>${agrEsc(r.email)}</td><td>${r.deals}</td><td>${agrEsc(agrMoney(r.pending))}</td><td>${agrEsc(agrMoney(r.owed))}</td><td>${agrEsc(agrMoney(r.paid))}</td></tr>`).join('')}</tbody></table></div></section>`;
}

function agrSalesTab(requested, hasPassword) {
  if (requested === 'commission-rate') return 'commission-rate';
  if (requested === 'password' && hasPassword) return 'password';
  return 'deals';
}

function agrCommissionRateHtml() {
  const tiers = [
    ['Tier 1', '150,000 - 250,000', '$250', '$125'],
    ['Tier 2', '250,000 - 400,000', '$350', '$200'],
    ['Tier 3', '400,000 - 750,000', '$500', '$250'],
    ['Tier 4', '750,000 - 1,250,000', '$650', '$350'],
    ['Tier 5', '1,250,000 - 3,000,000', '$1,200', '$500'],
    ['Tier 6', '3,000,000+', '$1,750', '$700'],
  ];
  const plans = [
    { name: 'Base Plan', setup: '$399', monthly: '$99', commission: '$300', includes: [
      'Custom website and hosting',
      'Domain name setup and maintenance',
      '1 included business email account',
      'Up to 5 website pages',
      'Up to 2 website modifications per month',
    ] },
    { name: 'Full Business Suite', setup: '$799', monthly: '$299', commission: '$600', includes: [
      'Everything in Base',
      'Up to 10 website pages',
      'Up to 5 included business email accounts (extra seats at $15/mo each)',
      'Google/Yelp Business Profile setup',
      'Up to 5 website modifications per month',
      'Contact or quote form that emails the owner when someone fills it out',
    ] },
    { name: 'Premier Suite', setup: '$1,999', monthly: '$499', commission: '$1,000', includes: [
      'Everything in Full Business Suite',
      'Up to 15 website pages',
      'Up to 10 included business email accounts',
      'Professional photo shoot at the business at launch',
      'Up to 10 website modifications per month, handled first',
      'Online booking button connected to the owner\'s booking tool',
      'Brand kit: logo refresh, colors, and matching social media and Google cover images',
      'Continued SEO (Search Engine Optimization)',
      'Quarterly business strategy and growth call',
    ] },
  ];
  return '<section class="agr-block agr-rate-section" aria-labelledby="agr-website-plans"><h2 id="agr-website-plans">Website plans</h2><div class="agr-block-body">'
    + '<p class="agr-plan-intro">Our websites and digital services are sold as three plans, and each plan has its own sales member commission.</p>'
    + '<div class="agr-plan-cards">'
    + plans.map(function(p) {
      return '<article class="agr-plan-card"><h3>' + agrEsc(p.name) + '</h3>'
        + '<p class="agr-plan-price"><span class="agr-plan-amount">' + agrEsc(p.setup) + '</span> setup + <span class="agr-plan-amount">' + agrEsc(p.monthly) + '</span>/mo</p>'
        + '<p class="agr-plan-commission">Sales member commission: <strong>' + agrEsc(p.commission) + '</strong></p>'
        + '<ul>' + p.includes.map(function(i) { return '<li>' + agrEsc(i) + '</li>'; }).join('') + '</ul></article>';
    }).join('')
    + '</div></div></section>'
    + '<section class="agr-block agr-rate-section" aria-labelledby="agr-signing-rates"><h2 id="agr-signing-rates">Creator Signing Rates</h2><div class="agr-block-body">'
    + '<p class="agr-lead">When a creator you bring in signs with SouthBridge Media, you are paid a signing rate. The rate depends on the creator\'s number of followers and whether they sign as exclusive or vendor.</p>'
    + '<div class="agr-rate-scroll" role="region" aria-labelledby="agr-signing-rates" tabindex="0"><table class="agr-table agr-rate-table"><thead><tr><th scope="col">Tier</th><th scope="col">Follower range</th><th scope="col">Exclusive signing rate</th><th scope="col">Vendor signing rate</th></tr></thead><tbody>'
    + tiers.map(function(t) { return '<tr><th scope="row">' + agrEsc(t[0]) + '</th><td>' + agrEsc(t[1]) + '</td><td data-label="Exclusive signing rate"><strong>' + agrEsc(t[2]) + '</strong></td><td data-label="Vendor signing rate"><strong>' + agrEsc(t[3]) + '</strong></td></tr>'; }).join('')
    + '</tbody></table></div></div></section>';
}

function agrSalesTabs(title, cls, deals, requested, password, status, base) {
  const active = agrSalesTab(requested, password != null);
  const tabs = [['deals', 'Transactions', deals], ['commission-rate', 'Commission Rate', agrCommissionRateHtml()]];
  const root = base || '/admin/deals';
  const href = function(id) {
    const q = new URLSearchParams();
    if (status) q.set('status', status);
    if (id !== 'deals') q.set('tab', id);
    const qs = q.toString();
    return root + (qs ? '?' + qs : '');
  };
  return '<div class="' + cls + ' agr-sales"><h1>' + agrEsc(title) + '</h1>'
    + '<div class="agr-sales-tabs" role="tablist" aria-label="Sales sections">'
    + tabs.map(function(t) {
      const on = t[0] === active;
      return '<a role="tab" id="agr-tab-' + t[0] + '" href="' + agrEsc(href(t[0])) + '" data-tab="' + t[0] + '" aria-controls="agr-panel-' + t[0] + '" aria-selected="' + on + '" tabindex="' + (on ? '0' : '-1') + '">' + t[1] + '</a>';
    }).join('')
    + '</div>'
    + tabs.map(function(t) {
      return '<div class="agr-sales-panel" role="tabpanel" id="agr-panel-' + t[0] + '" aria-labelledby="agr-tab-' + t[0] + '" tabindex="0"' + (t[0] === active ? '' : ' hidden') + '>' + t[2] + '</div>';
    }).join('')
    + '</div>';
}

async function agrRepHome(env, who, msg, origin, requestedTab, opts) {
  const ownOnly = !!(opts && opts.ownOnly);
  const base = (opts && opts.base) || '/admin/deals';
  const deals = await agrAttachSignsList(env, await agrListDeals(env, who, '', ownOnly));
  const commByDeal = await agrCommissionMap(env, who, ownOnly);
  const totals = agrCommissionTotals(deals, commByDeal);
  const fromField = ownOnly ? '<input type="hidden" name="from" value="sales">' : '';
  const contacts = await agrSendContacts(env, who);
  const body = `
    ${await agrPayoutPanel(env, who)}
    <section class="agr-block"><h2>Commission totals</h2><div class="agr-block-body">${agrTotalsTable(totals)}
    <p class="agr-lead">Paid is commission already marked paid. Owed is payable after the customer payment is received. Pending is waiting on that payment.</p></div></section>
    <section class="agr-block"><h2>Send an agreement</h2><div class="agr-block-body">
    ${agrSendStepperHtml()}
    </div></section>
    <form class="agr-send" method="post" action="/admin/deals/new">
      ${fromField}
      <div class="agr-send-grid">
        ${agrSendFieldsHtml(true, contacts)}
        <div class="agr-send-side">${agrSendExtrasHtml()}</div>
      </div>
      ${agrSendButtonHtml()}
    </form>
    <section class="agr-block"><h2>Your agreements</h2><div class="agr-block-body">${agrRepDealTable(deals, commByDeal)}
    ${await agrSignLinksHtml(env, deals, origin, ownOnly)}</div></section>
`;
  const passwordBody = `    <h1>Change password</h1>
    <form class="agr-form" method="post" action="/admin/deals/password">
      <label class="wide"><span>Current password</span><input type="password" name="current" required minlength="10" maxlength="200" autocomplete="current-password"></label>
      <label><span>New password</span><input type="password" name="password" required minlength="10" maxlength="200" autocomplete="new-password"></label>
      <label><span>Confirm password</span><input type="password" name="confirm" required minlength="10" maxlength="200" autocomplete="new-password"></label>
      <div class="wide"><button class="agr-btn" type="submit">Save password</button></div>
    </form>
`;
  const isPasswordTab = agrSalesTab(requestedTab, true) === 'password';
  const passwordPanel = (isPasswordTab && msg ? '<p class="msg" role="status">' + agrEsc(msg) + '</p>' : '') + passwordBody;
  if (isPasswordTab) return agrAdminShell('Change password', 'deals', '<div class="agr-rep agr-sales" id="agr-panel-password" data-password-view>' + passwordPanel + '</div>', '');
  return agrAdminShell('Sales', ownOnly ? 'sales' : 'deals', agrSalesTabs('Sales', 'agr-rep', body, requestedTab, null, '', base), msg);
}

async function agreementsAdmin(req, env, url, p, who, ctx) {
  await agrEnsure(env);
  if (!(await agrCanUse(who, env))) {
    return new Response(adminDoc('Not allowed', `<div class="login"><div class="box"><h1>Not allowed</h1><p>The agreements permission is required to send website plan agreements.</p><p class="foot"><a href="/admin">Back to dashboard</a></p></div></div>`), { status: 403, headers: adminHeaders() });
  }
  const owner = agrIsOwner(who, env);
  const msg = url.searchParams.get('msg') || '';
  const connect = await agrConnectAdmin(req, env, url, p, who);
  if (connect) return connect;

  if (p === '/admin/deals/password' && req.method === 'POST') {
    if (owner) return new Response('Not allowed', { status: 403, headers: adminHeaders() });
    const b = await readBody(req);
    const current = String(b.current || '');
    const password = String(b.password || '');
    const confirm = String(b.confirm || '');
    const row = await usersGet(env, who.email);
    const currentOk = row && row.pass_hash ? await usersVerify(current, row.pass_hash) : false;
    if (!currentOk) return new Response(null, { status: 303, headers: { location: '/admin/deals?tab=password&msg=' + encodeURIComponent('Current password was not correct.') } });
    if (password !== confirm) return new Response(null, { status: 303, headers: { location: '/admin/deals?tab=password&msg=' + encodeURIComponent('Those passwords do not match.') } });
    const set = await usersSetPassword(env, who.email, password);
    if (!set.ok) return new Response(null, { status: 303, headers: { location: '/admin/deals?tab=password&msg=' + encodeURIComponent(set.error) } });
    const fresh = await usersGet(env, who.email);
    const session = await usersMakeUserSession(env, who.email, fresh.pass_hash);
    const headers = new Headers({ location: '/admin/deals?tab=password&msg=' + encodeURIComponent('Password saved.'), 'cache-control': 'no-store' });
    headers.append('set-cookie', cookieSet(session, SESSION_TTL));
    return new Response(null, { status: 303, headers });
  }

  if (p === '/admin/sales' && req.method === 'GET') {
    if (!owner) return new Response('Not allowed', { status: 403, headers: adminHeaders() });
    return agrRepHome(env, who, msg, usersOrigin(url), url.searchParams.get('tab') || '', { ownOnly: true, base: '/admin/sales' });
  }

  if (p === '/admin/deals' && req.method === 'GET') {
    if (!owner) return agrRepHome(env, who, msg, usersOrigin(url), url.searchParams.get('tab') || '');
    const status = url.searchParams.get('status') || '';
    const rows = await agrAttachSignsList(env, await agrListDeals(env, who, status));
    const table = rows.length ? `<table class="agr-table agr-deals"><thead><tr><th>Customer</th><th>Plan</th><th>Status</th><th>Sales Representative</th><th>Updated</th></tr></thead><tbody>${rows.map((d) => `<tr><td data-label="Customer"><a href="/admin/deals/${d.id}">${agrEsc(d.customer_name)}</a><br>${agrEsc(d.business_name)}</td><td data-label="Plan">${agrEsc(agrTypeName(d))}</td><td data-label="Status">${agrEsc(agrIsVendor(d) ? agrSigningLabel(d) : (AGR_STATUS_LABEL[d.status] || d.status))}</td><td data-label="Sales Representative">${agrEsc(d.rep_email)}</td><td data-label="Updated">${agrEsc(fmtET(d.updated_at))}</td></tr>`).join('')}</tbody></table>` : `<p class="empty">No deals match this filter.</p>`;
    const body = `<h1>Deals</h1><p class="agr-lead">Owner view of every website plan deal. Commission is paid when the money is received, and all sales are final. ${agrEsc(agrStripeLabel(env))}.</p>
      <div class="agr-actions"><a class="agr-btn" href="/admin/deals/new">Send an agreement</a><a class="agr-btn sec" href="/admin/commissions">Commissions</a><a class="agr-btn sec" href="/admin/agreements/documents">Document templates</a><a class="agr-btn sec" href="/admin/agreements/template">Agreement template</a><a class="agr-btn sec" href="/admin/agreements/settings">Commission settings</a></div>
      ${await agrOwnerRepSummaryHtml(env)}
      ${await agrSignLinksHtml(env, rows, usersOrigin(url), true)}
      <section class="agr-block"><h2>Deal list</h2><div class="agr-block-body">${agrStatusTabs('/admin/deals', status)}${table}</div></section>`;
    return agrAdminShell('Deals', 'deals', agrSalesTabs('Deals', 'agr-owner', body.replace('<h1>Deals</h1>', ''), url.searchParams.get('tab') || '', null, status), msg);
  }

  if (p === '/admin/deals/new' && req.method === 'GET') {
    if (!owner) return new Response(null, { status: 302, headers: { location: '/admin/deals', 'cache-control': 'no-store' } });
    const contacts = await agrSendContacts(env, who);
    const body = `<h1>Send an agreement</h1>
      ${agrSendStepperHtml()}
      <p class="agr-lead">Pick an existing customer or enter a new one. After sending, copy the signing link and share it. The link expires and cannot be guessed.</p>
      <form class="agr-send" method="post" action="/admin/deals/new">
        <div class="agr-send-grid">
          ${agrSendFieldsHtml(false, contacts)}
          <div class="agr-send-side">${agrSendExtrasHtml()}</div>
        </div>
        ${agrSendButtonHtml()}
      </form>`;
    return agrAdminShell('Send an agreement', 'deals', body, msg);
  }

  if (p === '/admin/deals/new' && req.method === 'POST') {
    const b = await readBody(req);
    let contactId = Number(b.contact_id || 0) || null;
    const vendor = String(b.plan_key || '') === 'vendor';
    let name = String((vendor ? b.creator_name : b.customer_name) || '').trim().slice(0, 160);
    let business = String((vendor ? b.brand_name : b.business_name) || '').trim().slice(0, 160);
    let email = String((vendor ? b.creator_email : b.customer_email) || '').trim().toLowerCase().slice(0, 200);
    let phone = vendor ? String(b.creator_phone || '').trim().slice(0, 40) : '';
    let handle = vendor ? agrHandle(b.social_handle) : '';
    const fromSales = owner && String(b.from || '') === 'sales';
    if (contactId) {
      const c = await env.DB.prepare('SELECT * FROM contacts WHERE id = ?').bind(contactId).first();
      if (!c) return new Response(null, { status: 303, headers: { location: (owner ? (fromSales ? '/admin/sales' : '/admin/deals/new') : '/admin/deals') + '?msg=' + encodeURIComponent('That customer was not found.') } });
      if (!owner) {
        const ownerEmail = String(c.owner_email || '').toLowerCase();
        if (ownerEmail && ownerEmail !== String(who.email || '').toLowerCase()) {
          return new Response(null, { status: 303, headers: { location: '/admin/deals?msg=' + encodeURIComponent('You can use only customers assigned to you.') } });
        }
      }
      name = name || c.name || '';
      business = business || c.company || name;
      email = email || String(c.email || '').toLowerCase();
      if (vendor && (!phone || !handle)) {
        const latest = await env.DB.prepare('SELECT customer_phone, social_handle FROM agreement_deals WHERE contact_id = ? ORDER BY id DESC LIMIT 1').bind(contactId).first();
        phone = phone || String(c.phone || (latest && latest.customer_phone) || '').trim().slice(0, 40);
        handle = handle || agrHandle(c.social || (latest && latest.social_handle) || '');
      }
    }
    const plan = await agrPlan(env, String(b.plan_key || ''));
    if (!business) business = name;
    const sendBack = owner ? (fromSales ? '/admin/sales' : '/admin/deals/new') : '/admin/deals';
    const repEmail = String(who.email || '').toLowerCase();
    if (vendor) {
      if (!plan || !name || !business || !handle || !agrEmailOk(email) || !agrPhoneOk(phone)) {
        return new Response(null, { status: 303, headers: { location: sendBack + '?msg=' + encodeURIComponent('Enter the creator legal name, brand, social handle, a valid email, and a phone number.') } });
      }
    } else if (!plan || !name || !business || !agrEmailOk(email)) {
      return new Response(null, { status: 303, headers: { location: sendBack + '?msg=' + encodeURIComponent('Enter the customer name, a valid email, and a plan.') } });
    }
    if (!contactId) {
      const existing = await env.DB.prepare('SELECT id, owner_email FROM contacts WHERE email = ?').bind(email).first();
      if (existing) {
        if (!owner) {
          const ownerEmail = String(existing.owner_email || '').toLowerCase();
          if (ownerEmail && ownerEmail !== String(who.email || '').toLowerCase()) {
            return new Response(null, { status: 303, headers: { location: sendBack + '?msg=' + encodeURIComponent('You can use only customers assigned to you.') } });
          }
        }
        contactId = existing.id;
      } else {
        const now = agrNow();
        try {
          const ins = await env.DB.prepare('INSERT INTO contacts (name, company, email, phone, social, type, stage, source, owner_email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .bind(name, business, email, phone || null, handle || null, 'brand', 'proposal', 'agreement', String(who.email || '').toLowerCase(), now, now).run();
          contactId = ins.meta.last_row_id;
        } catch (err) {
          const raced = await env.DB.prepare('SELECT id FROM contacts WHERE email = ?').bind(email).first();
          if (!raced) throw err;
          contactId = raced.id;
        }
      }
    }
    const recent = await agrRecentSend(env, email, plan.key, repEmail);
    if (recent) {
      const next = owner ? '/admin/deals/' + recent.id : '/admin/deals';
      return new Response(null, { status: 303, headers: { location: next + '?msg=' + encodeURIComponent('This agreement was already sent. Copy the signing link below.') } });
    }
    const lockKey = email + '|' + plan.key + '|' + repEmail;
    const claim = await agrClaimSend(env, lockKey);
    if (!claim.claimed) {
      const existingId = claim.dealId || (await agrRecentSend(env, email, plan.key, repEmail) || {}).id;
      const next = owner && existingId ? '/admin/deals/' + existingId : sendBack;
      return new Response(null, { status: 303, headers: { location: next + '?msg=' + encodeURIComponent('This agreement was already sent. Copy the signing link below.') } });
    }
    const token = agrToken();
    const tokenHash = await agrSha256(token);
    const tokenEnc = await agrSealToken(env, token);
    const ttlH = Number(await agrSetting(env, 'sign_ttl_hours', '336')) || 336;
    const exp = new Date(Date.now() + ttlH * 3600 * 1000).toISOString();
    const now = agrNow();
    const publicId = agrPublicId();
    let dealId = 0;
    try {
      const ins = await env.DB.prepare(`INSERT INTO agreement_deals (public_id, contact_id, customer_name, business_name, customer_email, customer_phone, social_handle, plan_key, setup_cents, monthly_cents, commission_cents, status, rep_email, token_hash, token_expires_at, sign_token_enc, sent_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sent', ?, ?, ?, ?, ?, ?, ?)`)
        .bind(publicId, contactId, name, business, email, phone || null, handle || null, plan.key, plan.setup_cents, plan.monthly_cents, plan.commission_cents, repEmail, tokenHash, exp, tokenEnc, now, now, now).run();
      dealId = ins.meta.last_row_id;
      await env.DB.prepare('UPDATE agreement_send_locks SET deal_id = ? WHERE lock_key = ?').bind(dealId, lockKey).run();
    } catch (err) {
      await env.DB.prepare('DELETE FROM agreement_send_locks WHERE lock_key = ? AND deal_id = 0').bind(lockKey).run();
      throw err;
    }
    await agrEvent(env, dealId, 'sent', 'Agreement sent to ' + email + '.', who.email);
    const snapped = await agrSnapshotDeal(env, dealId, plan);
    const customName = String(b.custom_var_name || '').trim().slice(0, 40);
    const variables = {};
    if (customName) variables[customName] = String(b.custom_var_value || '').trim().slice(0, 160);
    const subject = String(b.email_subject || '').trim().slice(0, 180);
    const message = String(b.email_message || '').trim().slice(0, 2000);
    const expiration = String(b.expiration_date || '').trim().slice(0, 10);
    await env.DB.prepare(`UPDATE agreement_deals SET email_subject = ?, email_message = ?, allow_download = ?, email_pdf_on_complete = ?, document_type = ?, counterparty_name = ?, agreement_date = ?, expiration_date = ?, variables_json = ? WHERE id = ?`)
      .bind(subject || null, message || null, agrPostedOn(b.allow_download), agrPostedOn(b.email_pdf_on_complete), plan.name, business, now.slice(0, 10), expiration || null, JSON.stringify(variables), dealId).run();
    if (!snapped.ok) {
      await env.DB.prepare(`UPDATE agreement_deals SET status = 'void', void_reason = ?, updated_at = ? WHERE id = ?`).bind(snapped.error, agrNow(), dealId).run();
      return new Response(null, { status: 303, headers: { location: sendBack + '?msg=' + encodeURIComponent(snapped.error) } });
    }
    const origin = usersOrigin(url);
    const link = origin + '/agreement/' + token;
    const activeTpl = await agrActiveDocTemplate(env, agrDocKind(plan.key));
    const needsApproval = !owner && activeTpl && Number(activeTpl.require_approval);
    if (needsApproval) {
      await env.DB.prepare(`UPDATE agreement_deals SET status = 'pending_approval', approval_status = 'to approve', updated_at = ? WHERE id = ?`).bind(agrNow(), dealId).run();
      await agrEvent(env, dealId, 'approval', 'Waiting for owner approval.', who.email);
      return new Response(null, { status: 303, headers: { location: sendBack + '?msg=' + encodeURIComponent('Submitted for approval. The customer is emailed after the owner approves.') } });
    }
    const mailWork = agrDeliverAgreementMail(env, dealId, vendor, email, name, business, handle, plan, link, exp, origin);
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(mailWork);
    else await mailWork;
    const note = 'Agreement saved. Copy the signing link below if you need it.';
    const next = owner ? (fromSales ? '/admin/sales' : '/admin/deals/' + dealId) : '/admin/deals';
    return new Response(null, { status: 303, headers: { location: next + '?msg=' + encodeURIComponent(note) } });
  }

  const approve = p.match(/^\/admin\/deals\/(\d+)\/(approve|reject)$/);
  if (approve && req.method === 'POST') {
    if (!owner) return new Response('Not allowed', { status: 403, headers: adminHeaders() });
    const deal = await agrDealById(env, Number(approve[1]));
    if (!deal || deal.status !== 'pending_approval') return new Response(null, { status: 303, headers: { location: '/admin/deals?msg=' + encodeURIComponent('That agreement is not waiting for approval.') } });
    const b = await readBody(req);
    const note = String(b.message || '').trim().slice(0, 500);
    if (approve[2] === 'reject') {
      await env.DB.prepare(`UPDATE agreement_deals SET status = 'rejected', approval_status = 'rejected', approval_note = ?, updated_at = ? WHERE id = ?`).bind(note, agrNow(), deal.id).run();
      await agrEvent(env, deal.id, 'rejected', note || 'Rejected.', who.email);
      return new Response(null, { status: 303, headers: { location: '/admin/deals/' + deal.id + '?msg=' + encodeURIComponent('Agreement rejected.') } });
    }
    await env.DB.prepare(`UPDATE agreement_deals SET status = 'sent', approval_status = 'approved', approval_note = ?, sent_at = ?, updated_at = ? WHERE id = ?`).bind(note, agrNow(), agrNow(), deal.id).run();
    const token = await agrOpenToken(env, deal.sign_token_enc);
    const plan = await agrPlan(env, deal.plan_key);
    const link = usersOrigin(url) + '/agreement/' + token;
    await agrDeliverAgreementMail(env, deal.id, agrIsVendor(deal), deal.customer_email, deal.customer_name, deal.business_name, deal.social_handle, plan, link, deal.token_expires_at, usersOrigin(url));
    await agrEvent(env, deal.id, 'approved', note || 'Approved.', who.email);
    return new Response(null, { status: 303, headers: { location: '/admin/deals/' + deal.id + '?msg=' + encodeURIComponent('Agreement approved and sent.') } });
  }

  const relink = p.match(/^\/admin\/deals\/(\d+)\/relink$/);
  if (relink && req.method === 'POST') {
    const deal = await agrDealById(env, Number(relink[1]));
    if (!agrCanSeeDeal(who, env, deal)) return new Response('Not found', { status: 404, headers: adminHeaders() });
    if (deal.status === 'void') return new Response(null, { status: 303, headers: { location: '/admin/deals/' + deal.id } });
    const token = agrToken();
    const tokenHash = await agrSha256(token);
    const tokenEnc = await agrSealToken(env, token);
    const ttlH = Number(await agrSetting(env, 'sign_ttl_hours', '336')) || 336;
    const exp = new Date(Date.now() + ttlH * 3600 * 1000).toISOString();
    await env.DB.prepare('UPDATE agreement_deals SET token_hash = ?, token_expires_at = ?, sign_token_enc = ?, updated_at = ? WHERE id = ?')
      .bind(tokenHash, exp, tokenEnc, agrNow(), deal.id).run();
    await agrEvent(env, deal.id, 'relink', 'A new signing link was issued.', who.email);
    const next = owner ? '/admin/deals/' + deal.id : '/admin/deals';
    return new Response(null, { status: 303, headers: { location: next + '?msg=' + encodeURIComponent('New signing link ready. Copy it and send it to the customer.') } });
  }

  const detail = p.match(/^\/admin\/deals\/(\d+)$/);
  if (detail && req.method === 'GET') {
    const deal = await agrDealById(env, Number(detail[1]));
    if (!agrCanSeeDeal(who, env, deal)) return new Response('Not found', { status: 404, headers: adminHeaders() });
    const events = (await env.DB.prepare('SELECT * FROM agreement_events WHERE deal_id = ? ORDER BY id ASC').bind(deal.id).all()).results || [];
    const comm = await env.DB.prepare('SELECT * FROM agreement_commissions WHERE deal_id = ?').bind(deal.id).first();
    const stripeBits = [];
    if (deal.stripe_checkout_session_id) stripeBits.push(`<a href="https://dashboard.stripe.com/checkout/sessions/${agrEsc(deal.stripe_checkout_session_id)}" rel="noopener noreferrer">Checkout session</a>`);
    if (deal.stripe_subscription_id) stripeBits.push(`<a href="https://dashboard.stripe.com/subscriptions/${agrEsc(deal.stripe_subscription_id)}" rel="noopener noreferrer">Subscription</a>`);
    if (deal.stripe_invoice_id) stripeBits.push(`<a href="https://dashboard.stripe.com/invoices/${agrEsc(deal.stripe_invoice_id)}" rel="noopener noreferrer">Invoice</a>`);
    const frozen = deal.rendered_html ? `<section class="agr-block"><h2>Frozen agreement</h2><div class="agr-block-body"><div class="agr-doc">${agrEsc(deal.rendered_html)}</div><p>SHA-256: <code>${agrEsc(deal.rendered_sha256)}</code></p></div></section>` : '';
    const canVoid = deal.status !== 'void';
    const signingStatus = agrIsVendor(deal) ? agrSigningLabel(await agrAttachSigns(env, deal)) : (AGR_STATUS_LABEL[deal.status] || deal.status);
    const body = `<h1>${agrEsc(deal.customer_name)}</h1>
      <p class="agr-lead">${agrEsc(deal.business_name)}${deal.social_handle ? ', ' + agrEsc(deal.social_handle) : ''}, ${agrEsc(deal.customer_email)}${deal.customer_phone ? ', ' + agrEsc(deal.customer_phone) : ''}</p>
      <p><span class="agr-status ${agrEsc(deal.status)}">${agrEsc(signingStatus)}</span></p>
      <section class="agr-block"><h2>Agreement details</h2><div class="agr-block-body">
      <p>Document type: ${agrEsc(deal.document_type || agrTypeName(deal))}. Counterparty: ${agrEsc(deal.counterparty_name || deal.business_name)}. Agreement date: ${agrEsc(deal.agreement_date || '')}. Expiration: ${agrEsc(deal.expiration_date || 'none')}.</p>
      ${deal.approval_status && deal.status !== 'pending_approval' ? `<p>Approval: ${agrEsc(deal.approval_status)}</p>` : ''}
      <div class="agr-actions">
        ${owner ? '<a class="agr-btn sec" href="/admin/sales">Back to sales</a>' : ''}
        <a class="agr-btn sec" href="/admin/deals">${owner ? 'All deals' : 'Back to sales'}</a>
        ${deal.pdf_key ? `<a class="agr-btn" href="/admin/deals/${deal.id}/pdf">Download signed PDF</a>` : ''}
      </div>
      </div></section>
      ${owner && deal.status === 'pending_approval' ? `<section class="agr-block"><h2>Review and approval</h2><div class="agr-block-body"><p>Status: ${agrEsc(deal.approval_status || 'to approve')}</p>
        <button class="agr-btn agr-approve" type="button" data-agr-approve="approve">Approve</button>
        <button class="agr-btn agr-reject" type="button" data-agr-approve="reject">Reject</button>
        <dialog id="agr-approve-dialog"><form method="post" id="agr-approve-form"><p><label><span>Message</span><textarea name="message" maxlength="500"></textarea></label></p><button class="agr-btn" type="submit">Confirm</button></form></dialog>
      </div></section>` : ''}
      ${deal.status === 'void' ? '' : ((await agrDealSignLink(env, deal, usersOrigin(url))) ? `<section class="agr-block"><h2>Signing link</h2><div class="agr-block-body">${agrCopyLinkHtml(deal.id, await agrDealSignLink(env, deal, usersOrigin(url)))}</div></section>` : `<section class="agr-block"><h2>Signing link</h2><div class="agr-block-body"><p class="agr-lead">This deal was created before signing links were stored. Issue a new link to copy one.</p><form method="post" action="/admin/deals/${deal.id}/relink"><button class="agr-btn sec" type="submit">Issue a new signing link</button></form></div></section>`)}
      ${owner && agrIsVendor(deal) ? `<section class="agr-block"><h2>Countersign links</h2><div class="agr-block-body">${await agrCounterLinksHtml(env, deal, usersOrigin(url))}</div></section>` : (agrIsVendor(deal) ? `<p>${agrEsc(agrSigningLabel(deal))}</p>` : '')}
      <section class="agr-block"><h2>Payment and commission</h2><div class="agr-block-body"><dl>
        ${agrIsVendor(deal) ? `<div><dt>Payment</dt><dd>N/A</dd></div><div><dt>Commission</dt><dd>N/A</dd></div>` : `<div><dt>Setup</dt><dd>${agrEsc(agrMoney(deal.setup_cents))}</dd></div>
        <div><dt>Monthly</dt><dd>${agrEsc(agrMoney(deal.monthly_cents))}</dd></div>
        <div><dt>Commission</dt><dd>${agrEsc(agrMoney(deal.commission_cents))}${comm ? ', ' + agrEsc(comm.status) : ''}</dd></div>`}
        <div><dt>Sales Representative</dt><dd>${agrEsc(deal.rep_email)}</dd></div>
        ${agrIsVendor(deal) ? '' : `<div class="wide"><dt>Stripe</dt><dd>${agrEsc(agrStripeLabel(env))}${stripeBits.length ? '. ' + stripeBits.join(', ') : ''}</dd></div>`}
      </dl></div></section>
      ${frozen}
      <section class="agr-block"><h2>Timeline</h2><div class="agr-block-body"><ol class="agr-tl">${events.map((e) => `<li><time>${agrEsc(e.at)} UTC</time>${agrEsc(e.kind)}: ${agrEsc(e.detail || '')}</li>`).join('') || '<li>No events yet.</li>'}</ol></div></section>
      ${canVoid ? `<section class="agr-block"><h2>Void this agreement</h2><div class="agr-block-body"><p class="agr-lead">A signed agreement cannot be edited. Void it with a reason if it should no longer be used.</p><form class="agr-form" method="post" action="/admin/deals/${deal.id}/void"><label class="wide"><span>Reason</span><textarea name="reason" required maxlength="500"></textarea></label><div class="wide"><button class="agr-btn danger" type="submit">Void agreement</button></div></form></div></section>` : `<p class="agr-note">Voided: ${agrEsc(deal.void_reason || '')}</p>`}`;
    return agrAdminShell('Deal', 'deals', body, msg);
  }

  const pdf = p.match(/^\/admin\/deals\/(\d+)\/pdf$/);
  if (pdf && req.method === 'GET') {
    const deal = await agrDealById(env, Number(pdf[1]));
    if (!agrCanSeeDeal(who, env, deal) || !deal.pdf_key) return new Response('Not found', { status: 404, headers: adminHeaders() });
    const file = await agrLoadFile(env, deal.pdf_key);
    if (!file) return new Response('Not found', { status: 404, headers: adminHeaders() });
    return new Response(file.body, { headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="southbridge-agreement-' + deal.public_id + '.pdf"', 'cache-control': 'no-store' } });
  }

  const voidP = p.match(/^\/admin\/deals\/(\d+)\/void$/);
  if (voidP && req.method === 'POST') {
    const deal = await agrDealById(env, Number(voidP[1]));
    if (!agrCanSeeDeal(who, env, deal)) return new Response('Not found', { status: 404, headers: adminHeaders() });
    if (deal.status === 'void') return new Response(null, { status: 303, headers: { location: '/admin/deals/' + deal.id } });
    const b = await readBody(req);
    const reason = String(b.reason || '').trim().slice(0, 500);
    if (!reason) return new Response(null, { status: 303, headers: { location: '/admin/deals/' + deal.id + '?msg=' + encodeURIComponent('Enter a reason to void this agreement.') } });
    const now = agrNow();
    await env.DB.prepare(`UPDATE agreement_deals SET status = 'void', void_reason = ?, voided_at = ?, voided_by = ?, token_hash = ?, updated_at = ? WHERE id = ?`)
      .bind(reason, now, who.email, 'void-' + deal.id + '-' + agrToken().slice(0, 12), now, deal.id).run();
    await agrEvent(env, deal.id, 'void', reason, who.email);
    return new Response(null, { status: 303, headers: { location: '/admin/deals/' + deal.id + '?msg=' + encodeURIComponent('Agreement voided.') } });
  }

  if (p === '/admin/commissions' && req.method === 'GET') {
    if (!owner) return new Response(null, { status: 302, headers: { location: '/admin/deals', 'cache-control': 'no-store' } });
    let sql = 'SELECT c.*, d.customer_name, d.business_name, d.plan_key FROM agreement_commissions c JOIN agreement_deals d ON d.id = c.deal_id';
    sql += ' ORDER BY c.id DESC LIMIT 300';
    const rows = (await env.DB.prepare(sql).all()).results || [];
    const owed = rows.filter((r) => r.status === 'owed').reduce((n, r) => n + Number(r.amount_cents || 0), 0);
    const table = rows.length ? `<table class="agr-table"><thead><tr><th>Customer</th><th>Sales Representative</th><th>Amount</th><th>Status</th><th>Owed</th></tr></thead><tbody>${rows.map((r) => `<tr><td><a href="/admin/deals/${r.deal_id}">${agrEsc(r.customer_name)}</a></td><td>${agrEsc(r.rep_email)}</td><td>${agrEsc(agrMoney(r.amount_cents))}</td><td>${agrEsc(r.status === 'owed' ? 'Payable' : r.status === 'paid' ? 'Paid' : r.status)}</td><td>${agrEsc(r.owed_at)}</td></tr>`).join('')}</tbody></table>` : `<p class="empty">No commission entries yet.</p>`;
    const pay = `<section class="agr-block"><h2>Mark a commission paid</h2><div class="agr-block-body"><form class="agr-form" method="post" action="/admin/commissions/pay"><label><span>Commission id</span><input name="id" required></label><label><span>Paid date</span><input type="date" name="paid_at" required></label><label class="wide"><span>Note</span><input name="note" maxlength="300"></label><div class="wide"><button class="agr-btn" type="submit">Mark paid</button></div></form></div></section>`;
    const body = `<h1>Commissions</h1><p class="agr-lead">Owner view of commissions. Amount still owed: ${agrEsc(agrMoney(owed))}. Commission is paid when the money is received.</p>${await agrOwnerRepSummaryHtml(env)}<section class="agr-block"><h2>Commission list</h2><div class="agr-block-body">${table}</div></section>${await agrCommissionPayButtons(env, rows)}${pay}`;
    return agrAdminShell('Commissions', 'deals', body, msg);
  }

  if (p === '/admin/commissions/pay' && req.method === 'POST') {
    if (!owner) return new Response('Not allowed', { status: 403, headers: adminHeaders() });
    const b = await readBody(req);
    const id = Number(b.id);
    const paidAt = String(b.paid_at || '').trim();
    const note = String(b.note || '').trim().slice(0, 300);
    const row = await env.DB.prepare('SELECT * FROM agreement_commissions WHERE id = ?').bind(id).first();
    if (!row) return new Response(null, { status: 303, headers: { location: '/admin/commissions?msg=' + encodeURIComponent('Commission not found.') } });
    await env.DB.prepare(`UPDATE agreement_commissions SET status = 'paid', paid_at = ?, paid_note = ?, paid_by = ? WHERE id = ?`).bind(paidAt, note, who.email, id).run();
    await agrEvent(env, row.deal_id, 'commission_paid', note || 'Marked paid.', who.email);
    return new Response(null, { status: 303, headers: { location: '/admin/commissions?msg=' + encodeURIComponent('Commission marked paid.') } });
  }

  if (p.startsWith('/admin/agreements/documents')) return agrDocsAdmin(req, env, url, p, who);
  if ((p === '/admin/agreements/template' || p === '/admin/agreements/settings') && !owner) {
    return new Response('Not allowed', { status: 403, headers: adminHeaders() });
  }
  if (p === '/admin/agreements/template' && req.method === 'GET') {
    const tpl = await agrTemplate(env);
    const body = `<h1>Agreement template</h1><p class="agr-lead">This is the editable Website Services Agreement. It is not lawyer-reviewed. Placeholders: customer_name, business_name, plan_name, setup_price, monthly_price, date, includes.</p>
      <form class="agr-form" method="post" action="/admin/agreements/template">
        <label class="wide"><span>Title</span><input name="title" value="${agrEsc(tpl.title)}" required></label>
        <label class="wide"><span>Body</span><textarea name="body" rows="28" required>${agrEsc(tpl.body)}</textarea></label>
        <div class="wide"><button class="agr-btn" type="submit">Save template</button></div>
      </form>`;
    return agrAdminShell('Agreement template', 'deals', body, msg);
  }
  if (p === '/admin/agreements/template' && req.method === 'POST') {
    const b = await readBody(req);
    const title = String(b.title || '').trim().slice(0, 200);
    const body = String(b.body || '').trim().slice(0, 40000);
    if (!title || !body) return new Response(null, { status: 303, headers: { location: '/admin/agreements/template?msg=' + encodeURIComponent('Title and body are required.') } });
    await env.DB.prepare(`UPDATE agreement_templates SET title = ?, body = ?, updated_by = ?, updated_at = ? WHERE slug = 'website-plan'`).bind(title, body, who.email, agrNow()).run();
    return new Response(null, { status: 303, headers: { location: '/admin/agreements/template?msg=' + encodeURIComponent('Template saved.') } });
  }
  if (p === '/admin/agreements/settings' && req.method === 'GET') {
    const full = await agrSetting(env, 'full_commission_cents', '60000');
    const dollars = (Number(full || 0) / 100).toFixed(2);
    const body = `<h1>Commission settings</h1><p class="agr-lead">Base Plan commission stays $300. Full Business Suite commission defaults to $600. Premier Suite commission stays $1,000. Commission is paid when the money is received.</p>
      <section class="agr-block"><h2>Full Business Suite commission</h2><div class="agr-block-body"><form class="agr-form" method="post" action="/admin/agreements/settings">
        <label><span>Full Business Suite commission (USD)</span><input name="full_commission" value="${agrEsc(dollars)}" inputmode="decimal"></label>
        <div class="wide"><button class="agr-btn" type="submit">Save settings</button></div>
      </form></div></section>`;
    return agrAdminShell('Commission settings', 'deals', body, msg);
  }
  if (p === '/admin/agreements/settings' && req.method === 'POST') {
    const b = await readBody(req);
    const dollars = Number(String(b.full_commission || '0').replace(/[^0-9.]/g, ''));
    const cents = Number.isFinite(dollars) && dollars > 0 ? Math.round(dollars * 100) : 0;
    await env.DB.prepare(`INSERT OR REPLACE INTO agreement_settings (key, value, updated_at) VALUES ('full_commission_cents', ?, ?)`).bind(String(cents), agrNow()).run();
    return new Response(null, { status: 303, headers: { location: '/admin/agreements/settings?msg=' + encodeURIComponent('Settings saved.') } });
  }

  return null;
}

async function agreementsPublic(req, env, url, p) {
  if (!p.startsWith('/agreement/') && !p.startsWith('/agreement-assets/')) return null;
  await agrEnsure(env);
  const ip = agrIp(req);
  const asset = p.startsWith('/agreement-assets/') || /\/(document|download|page\/\d+)$/.test(p);
  if (asset) {
    if (!(await agrRateLimit(env, 'sign-asset', ip, 240, 15 * 60 * 1000))) {
      return new Response('Too many requests. Try again later.', { status: 429, headers: { 'cache-control': 'no-store' } });
    }
  } else if (!(await agrRateLimit(env, req.method === 'POST' ? 'sign-post' : 'sign', ip, req.method === 'POST' ? 20 : 60, 15 * 60 * 1000))) {
    return new Response('Too many requests. Try again later.', { status: 429, headers: { 'cache-control': 'no-store' } });
  }
  if (p === '/agreement-assets/pdf.min.mjs' || p === '/agreement-assets/pdf.worker.min.mjs') return agrPdfJsAsset(p);
  const m = p.match(/^\/agreement\/([a-f0-9]{64})(?:\/(sign|pay|paid|document|download|page\/\d+))?$/);
  if (!m) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  const token = m[1];
  const action = m[2] || '';
  const hash = await agrSha256(token);
  let deal = await agrDealByTokenHash(env, hash);
  let countersign = null;
  if (!deal) {
    countersign = await env.DB.prepare('SELECT * FROM agreement_countersigns WHERE token_hash = ?').bind(hash).first();
    if (countersign) deal = await agrDealById(env, countersign.deal_id);
  }
  const nonce = b64u(crypto.getRandomValues(new Uint8Array(16)));
  if (!deal || deal.status === 'void' || deal.status === 'pending_approval' || deal.status === 'rejected') return new Response(agrPublicDoc('Agreement', '<main id="main" class="agr-sign"><h1>This agreement is not available</h1><p>The link is invalid, expired, or voided.</p></main>', nonce), { status: 404, headers: agrPublicHeaders(nonce) });
  if (agrIsVendor(deal)) await agrEnsureCountersigns(env, deal);
  await agrAttachSigns(env, deal);
  const alreadySigned = countersign ? !!countersign.signed_at : !!deal.signed_at;
  const expiresAt = countersign ? countersign.token_expires_at : deal.token_expires_at;
  if (expiresAt && Date.parse(expiresAt) < Date.now() && !alreadySigned && !(agrIsVendor(deal) && deal.status === 'signed')) {
    return new Response(agrPublicDoc('Agreement', '<main id="main" class="agr-sign"><h1>This signing link has expired</h1><p>Ask your SouthBridge Media contact to send a new agreement.</p></main>', nonce), { status: 410, headers: agrPublicHeaders(nonce) });
  }
  const plan = await agrPlan(env, deal.plan_key);
  const tpl = await agrTemplate(env, deal);
  const vendorDone = agrIsVendor(deal) && (deal.status === 'signed' || agrVendorComplete(deal));
  const snap = agrSnapshot(deal);

  if (action === 'document' && req.method === 'GET') {
    if (!snap || !snap.pdf_key) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
    const file = await agrLoadFile(env, snap.pdf_key);
    if (!file) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
    return new Response(file.body, { headers: { 'content-type': 'application/pdf', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  }
  if (action && action.startsWith('page/') && req.method === 'GET') {
    return agrServePageImage(env, snap, action.slice(5));
  }
  if (action === 'download' && req.method === 'GET') {
    const fully = agrIsVendor(deal) ? (deal.status === 'signed' || agrVendorComplete(deal)) : !!deal.signed_at;
    if (!fully || !deal.pdf_key) return new Response('The final PDF is available after every recipient has signed.', { status: 409, headers: { 'cache-control': 'no-store' } });
    if (deal.allow_download != null && Number(deal.allow_download) === 0) return new Response('Downloading is turned off for this agreement.', { status: 403, headers: { 'cache-control': 'no-store' } });
    const file = await agrLoadFile(env, deal.pdf_key);
    if (!file) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
    return new Response(file.body, { headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="southbridge-agreement.pdf"', 'cache-control': 'no-store' } });
  }

  if (!action && req.method === 'GET') {
    await agrCropDealImages(deal);
    if (!countersign && deal.status === 'sent') {
      await env.DB.prepare(`UPDATE agreement_deals SET status = 'viewed', viewed_at = ?, updated_at = ? WHERE id = ? AND status = 'sent'`).bind(agrNow(), agrNow(), deal.id).run();
      await agrEvent(env, deal.id, 'viewed', 'Customer opened the signing page.', deal.customer_email);
    }
    const role = agrSignRole(deal, countersign);
    const signed = countersign ? !!countersign.signed_at : !!deal.signed_at;
    const rendered = deal.rendered_html || agrFill(tpl.body, deal, plan);
    const docHtml = signed || deal.rendered_html ? agrInkHtml(agrEsc(rendered), deal) : agrDocHtml(agrInteractiveText(deal, plan, tpl), role, deal, true);
    const fullySigned = agrIsVendor(deal) ? vendorDone : !!deal.signed_at;
    const docView = snap ? agrDocSignHtml(deal, role, token, snap, !signed) : null;
    const requiredCount = docView ? docView.requiredCount : agrRequiredSpots(role).length;
    const vendorNote = agrIsVendor(deal)
      ? (vendorDone ? '<p>This Vendor Creator Agreement is signed. There is no payment step.</p>' : '<p>This Vendor Creator Agreement is fully executed when the creator, Matthew Morrow, and Adam Vanderloop have all signed.</p>')
      : '';
    const signedNote = countersign
      ? `<p>This agreement was signed by ${agrEsc(countersign.signer_name)} on ${agrEsc(countersign.signed_at)} UTC.</p>${vendorNote}`
      : `<p>This agreement was signed by ${agrEsc(deal.signer_name)} on ${agrEsc(deal.signed_at)} UTC.</p>${agrIsVendor(deal) ? vendorNote : `<p><a class="agr-btn" href="/agreement/${token}/pay">Continue to payment</a></p>`}`;
    const lead = countersign
      ? `Please read the agreement, adopt your signature and initials, and complete each marked spot to sign as ${agrEsc(countersign.name)}, Member.`
      : 'Please read the agreement, adopt your signature and initials, and complete each marked spot.';
    const legend = `<ul class="agr-legend" aria-label="Signer colors"><li><span class="agr-swatch" aria-hidden="true"></span>Creator</li><li><span class="agr-swatch matt" aria-hidden="true"></span>Matthew Morrow</li><li><span class="agr-swatch adam" aria-hidden="true"></span>Adam Vanderloop</li><li><span class="agr-swatch done" aria-hidden="true"></span>Completed</li><li><span class="agr-swatch wait" aria-hidden="true"></span>Other signer</li></ul>`;
    const body = snap ? `${agrRecipientHeader(deal, token, tpl.title, fullySigned)}<main id="main" class="agr-sign agr-recip"><h1 class="agr-sr">${agrEsc(tpl.title)}</h1>
      ${signed ? `<section class="agr-doc-stage"><h2>Document</h2><div class="agr-doc-stage-body">${legend}${docView.html}${signedNote}</div></section>` : `<form id="agr-sign-form" method="post" action="/agreement/${token}/sign">
        <div class="agr-sign-stage">
        <div class="agr-guide">
          <div class="agr-guide-bar">
            <button class="agr-btn header-cta" type="button" id="agr-next">Next</button>
            <p id="agr-count" aria-live="polite">0 of ${requiredCount} required</p>
            <button class="agr-btn" type="submit" id="agr-finish" disabled>Sign</button>
          </div>
          <div class="agr-signing" id="agr-signing" hidden>
            <div class="agr-signing-bar" role="progressbar" aria-label="Saving your signed agreement" aria-valuetext="Saving"></div>
            <p id="agr-signing-status" aria-live="assertive">Saving your signed agreement, this can take a few seconds.</p>
          </div>
        </div>
        <section class="agr-consent" aria-labelledby="agr-consent-title">
          <h2 id="agr-consent-title">Consent</h2>
          <div class="agr-consent-body"><label class="agr-check"><input type="checkbox" name="consent" value="1" required> <span>${agrEsc(AGR_CONSENT)}</span></label></div>
        </section>
        <section class="agr-adopt" id="agr-adopt" aria-labelledby="agr-adopt-title">
          <h2 id="agr-adopt-title">Adopt your signature</h2>
          <div class="agr-adopt-body">
          <label><span>Full legal name</span><input id="agr-signer-name" name="signer_name" required maxlength="160" autocomplete="name"></label>
          <div class="agr-preview" id="agr-sign-preview" aria-live="polite"></div>
          <p><button class="agr-btn sec" type="button" id="agr-draw-sign">Draw signature instead</button></p>
          <canvas id="agr-pad" class="agr-pad" width="640" height="160" tabindex="0" hidden aria-label="Draw your signature"></canvas>
          <p class="agr-draw-actions" id="agr-clear-wrap" hidden><button class="agr-btn sec" type="button" id="agr-clear">Clear signature drawing</button></p>
          <label><span>Initials</span><input id="agr-initials-input" maxlength="6" autocomplete="off"></label>
          <div class="agr-preview" id="agr-init-preview" aria-live="polite"></div>
          <p><button class="agr-btn sec" type="button" id="agr-draw-init">Draw initials instead</button></p>
          <canvas id="agr-init-pad" class="agr-pad agr-init-pad" width="320" height="120" tabindex="0" hidden aria-label="Draw your initials"></canvas>
          <p class="agr-draw-actions" id="agr-clear-init-wrap" hidden><button class="agr-btn sec" type="button" id="agr-clear-init">Clear initials drawing</button></p>
          <p><button class="agr-btn header-cta" type="button" id="agr-adopt-btn">Adopt and continue</button></p>
          </div>
        </section>
        <input type="hidden" name="signature" id="agr-signature" value="">
        <input type="hidden" name="initials_image" id="agr-initials-image" value="">
        <input type="hidden" name="spots" id="agr-spots" value="">
        <input type="hidden" name="initials" id="agr-initials" value="">
        <input type="hidden" name="adopted" id="agr-adopted" value="">
        <input type="hidden" name="fields" id="agr-fields" value="">
        <section class="agr-doc-stage" aria-labelledby="agr-doc-title"><h2 id="agr-doc-title">Document</h2><div class="agr-doc-stage-body">${legend}${docView.html}</div></section>
        </div>
      </form>`}</main>` : `<main id="main" class="agr-sign"><p>SouthBridge Media</p><h1>${agrEsc(tpl.title)}</h1>
      <p class="agr-lead">${lead}</p>
      ${signed ? `<div class="agr-doc">${docHtml}</div>${signedNote}` : `<form id="agr-sign-form" method="post" action="/agreement/${token}/sign">
        <div class="agr-guide">
          <label class="agr-check"><input type="checkbox" name="consent" value="1" required> <span>${agrEsc(AGR_CONSENT)}</span></label>
          <div class="agr-guide-bar">
            <button class="agr-btn sec header-cta" type="button" id="agr-next">Next</button>
            <p id="agr-count" aria-live="polite">0 of ${requiredCount} required</p>
            <button class="agr-btn" type="submit" id="agr-finish" disabled>Sign</button>
          </div>
          <div class="agr-signing" id="agr-signing" hidden>
            <div class="agr-signing-bar" role="progressbar" aria-label="Saving your signed agreement" aria-valuetext="Saving"></div>
            <p id="agr-signing-status" aria-live="assertive">Saving your signed agreement, this can take a few seconds.</p>
          </div>
        </div>
        <section class="agr-adopt" id="agr-adopt" aria-labelledby="agr-adopt-title">
          <h2 id="agr-adopt-title">Adopt your signature</h2>
          <label><span>Full legal name</span><input id="agr-signer-name" name="signer_name" required maxlength="160" autocomplete="name"></label>
          <div class="agr-preview" id="agr-sign-preview" aria-live="polite"></div>
          <p><button class="agr-btn sec" type="button" id="agr-draw-sign">Draw signature instead</button></p>
          <canvas id="agr-pad" class="agr-pad" width="640" height="160" tabindex="0" hidden aria-label="Draw your signature"></canvas>
          <p class="agr-draw-actions" id="agr-clear-wrap" hidden><button class="agr-btn sec" type="button" id="agr-clear">Clear signature drawing</button></p>
          <label><span>Initials</span><input id="agr-initials-input" maxlength="6" autocomplete="off"></label>
          <div class="agr-preview" id="agr-init-preview" aria-live="polite"></div>
          <p><button class="agr-btn sec" type="button" id="agr-draw-init">Draw initials instead</button></p>
          <canvas id="agr-init-pad" class="agr-pad agr-init-pad" width="320" height="120" tabindex="0" hidden aria-label="Draw your initials"></canvas>
          <p class="agr-draw-actions" id="agr-clear-init-wrap" hidden><button class="agr-btn sec" type="button" id="agr-clear-init">Clear initials drawing</button></p>
          <p><button class="agr-btn header-cta" type="button" id="agr-adopt-btn">Adopt and continue</button></p>
        </section>
        <input type="hidden" name="signature" id="agr-signature" value="">
        <input type="hidden" name="initials_image" id="agr-initials-image" value="">
        <input type="hidden" name="spots" id="agr-spots" value="">
        <input type="hidden" name="initials" id="agr-initials" value="">
        <input type="hidden" name="adopted" id="agr-adopted" value="">
        <input type="hidden" name="fields" id="agr-fields" value="">
        ${docView ? docView.html : `<div class="agr-doc">${docHtml}</div>`}
      </form>`}</main>`;
    return new Response(agrPublicDoc('Sign agreement', body, nonce), { headers: agrPublicHeaders(nonce) });
  }

  if (action === 'sign' && req.method === 'POST') {
    if (countersign ? countersign.signed_at : deal.signed_at) return new Response(null, { status: 303, headers: { location: '/agreement/' + token + (agrIsVendor(deal) || countersign ? '' : '/pay') } });
    const b = await readBody(req);
    const consent = String(b.consent || '') === '1';
    const signer = String(b.signer_name || '').trim().slice(0, 160);
    if (!consent) {
      return new Response(agrPublicDoc('Sign agreement', '<main id="main" class="agr-sign"><h1>Consent is required</h1><p>Check the electronic business consent box before signing.</p><p><a href="/agreement/' + token + '">Return to the agreement</a></p></main>', nonce), { status: 400, headers: agrPublicHeaders(nonce) });
    }
    if (signer.length < 2) {
      return new Response(agrPublicDoc('Sign agreement', '<main id="main" class="agr-sign"><h1>Legal name is required</h1><p>Type your full legal name to sign.</p><p><a href="/agreement/' + token + '">Return to the agreement</a></p></main>', nonce), { status: 400, headers: agrPublicHeaders(nonce) });
    }
    const role = agrSignRole(deal, countersign);
    const snapNow = agrSnapshot(deal);
    if (snapNow) {
      const signRole = agrDocRoleForSign(role);
      const need = (snapNow.fields || []).filter((f) => f.role === signRole && Number(f.required) && (f.field_type === 'signature' || f.field_type === 'initials' || f.field_type === 'checkbox'));
      const done = String(b.fields || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (need.some((f) => !done.includes(String(f.id)))) {
        return new Response(agrPublicDoc('Sign agreement', '<main id="main" class="agr-sign"><h1>Finish the marked spots</h1><p>Complete every required field on the agreement before signing.</p><p><a href="/agreement/' + token + '">Return to the agreement</a></p></main>', nonce), { status: 400, headers: agrPublicHeaders(nonce) });
      }
    }
    const required = agrRequiredSpots(role);
    const spots = String(b.spots || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!snapNow && required.some((spot) => !spots.includes(spot))) {
      return new Response(agrPublicDoc('Sign agreement', '<main id="main" class="agr-sign"><h1>Finish the marked spots</h1><p>Complete every Sign here and Initial here tag on the agreement before signing.</p><p><a href="/agreement/' + token + '">Return to the agreement</a></p></main>', nonce), { status: 400, headers: agrPublicHeaders(nonce) });
    }
    const initials = String(b.initials || '').trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || agrInitialsFromName(signer);
    if (initials.length < 2) {
      return new Response(agrPublicDoc('Sign agreement', '<main id="main" class="agr-sign"><h1>Initials are required</h1><p>Adopt your initials and initial each marked page before signing.</p><p><a href="/agreement/' + token + '">Return to the agreement</a></p></main>', nonce), { status: 400, headers: agrPublicHeaders(nonce) });
    }
    const png = agrPngOk(b.signature) ? String(b.signature) : '';
    const initPng = agrPngOk(b.initials_image) ? String(b.initials_image) : '';
    if (String(b.adopted || '') !== '1' || !png || !initPng) {
      return new Response(agrPublicDoc('Sign agreement', '<main id="main" class="agr-sign"><h1>Adopt your signature</h1><p>Adopt both a signature and initials before signing.</p><p><a href="/agreement/' + token + '">Return to the agreement</a></p></main>', nonce), { status: 400, headers: agrPublicHeaders(nonce) });
    }
    const now = agrNow();
    const pages = role === 'client' ? ['1'] : ['1', '2', '3'];
    const initialsMap = {};
    for (const page of pages) initialsMap[page] = { value: initials, at: now };
    const initialsJson = JSON.stringify(initialsMap);
    const ua = String(req.headers.get('user-agent') || '').slice(0, 400);
    if (countersign) {
      await env.DB.prepare(`UPDATE agreement_countersigns SET signer_name = ?, signed_at = ?, signer_ip = ?, signer_ua = ?, consent_text = ?, consent_at = ?, signature_png = ?, initials_json = ?, initials_png = ? WHERE id = ? AND signed_at IS NULL`)
        .bind(signer, now, ip, ua, AGR_CONSENT, now, png, initialsJson, initPng, countersign.id).run();
      await agrEvent(env, deal.id, 'countersigned', countersign.name + ' signed as ' + signer + '.', signer);
      const fresh = await agrDealById(env, deal.id);
      await agrFinalizeVendor(env, fresh, plan);
      return new Response(null, { status: 303, headers: { location: '/agreement/' + token } });
    }
    if (agrIsVendor(deal)) {
      await env.DB.prepare(`UPDATE agreement_deals SET status = CASE WHEN status = 'sent' THEN 'viewed' ELSE status END, signer_name = ?, signer_email = ?, signed_at = ?, signer_ip = ?, signer_ua = ?, consent_text = ?, consent_at = ?, signature_png = ?, initials_json = ?, initials_png = ?, updated_at = ? WHERE id = ? AND signed_at IS NULL`)
        .bind(signer, deal.customer_email, now, ip, ua, AGR_CONSENT, now, png, initialsJson, initPng, now, deal.id).run();
      await agrEvent(env, deal.id, 'creator_signed', 'Creator signed as ' + signer + '.', signer);
      const fresh = await agrDealById(env, deal.id);
      await agrFinalizeVendor(env, fresh, plan);
      return new Response(null, { status: 303, headers: { location: '/agreement/' + token } });
    }
    deal.signer_name = signer;
    deal.signed_at = now;
    deal.initials_json = initialsJson;
    deal.signature_png = png;
    deal.initials_png = initPng;
    const rendered = agrFill(tpl.body, deal, plan);
    const sha = await agrSha256(rendered);
    await env.DB.prepare(`UPDATE agreement_deals SET status = 'signed', rendered_html = ?, rendered_sha256 = ?, signer_name = ?, signer_email = ?, signed_at = ?, signer_ip = ?, signer_ua = ?, consent_text = ?, consent_at = ?, signature_png = ?, initials_json = ?, initials_png = ?, updated_at = ? WHERE id = ? AND signed_at IS NULL`)
      .bind(rendered, sha, signer, deal.customer_email, now, ip, ua, AGR_CONSENT, now, png, initialsJson, initPng, now, deal.id).run();
    const frozen = await agrDealById(env, deal.id);
    if (frozen.rendered_sha256 !== sha) {
      return new Response('The signed agreement could not be frozen.', { status: 500 });
    }
    const pdfBytes = frozen.doc_snapshot_json ? await agrStampPdf(env, frozen, plan) : await agrBuildPdf(frozen, plan);
    const key = 'agreements/' + frozen.public_id + '.pdf';
    await agrStoreFile(env, key, pdfBytes, 'application/pdf');
    await env.DB.prepare('UPDATE agreement_deals SET pdf_key = ? WHERE id = ?').bind(key, deal.id).run();
    await agrEvent(env, deal.id, 'signed', 'Signed by ' + signer + '. Hash ' + sha + '.', signer);
    const mailText = 'Attached is the signed SouthBridge Media website plan agreement for ' + frozen.business_name + '.\nSHA-256: ' + sha + '\nSigned at (UTC): ' + now + '\n';
    const sendPdf = frozen.email_pdf_on_complete == null || Number(frozen.email_pdf_on_complete) === 1;
    const customerMail = sendPdf ? await agrSendEmail(env, frozen.customer_email, 'Your signed SouthBridge Media agreement', mailText, pdfBytes, 'southbridge-agreement.pdf') : { ok: true };
    if (!customerMail.ok) await agrEvent(env, deal.id, 'email_failed', 'Signed copy to customer failed: ' + customerMail.error, frozen.customer_email);
    const ownerMail = await agrSendEmail(env, AGR_OWNER, 'Signed website plan agreement: ' + frozen.business_name, mailText, pdfBytes, 'southbridge-agreement.pdf');
    if (!ownerMail.ok) await agrEvent(env, deal.id, 'email_failed', 'Signed copy to owner failed: ' + ownerMail.error, AGR_OWNER);
    return new Response(null, { status: 303, headers: { location: '/agreement/' + token + '/pay' } });
  }

  if (action === 'pay' && (req.method === 'GET' || req.method === 'POST')) {
    if (agrIsVendor(deal)) {
      if (deal.status !== 'signed') return new Response(null, { status: 303, headers: { location: '/agreement/' + token } });
      return new Response(agrPublicDoc('Agreement signed', '<main id="main" class="agr-sign"><h1>Agreement signed</h1><p>This Vendor Creator Agreement is signed. There is no payment step.</p></main>', nonce), { headers: agrPublicHeaders(nonce) });
    }
    if (!deal.signed_at) return new Response(null, { status: 303, headers: { location: '/agreement/' + token } });
    if (!agrStripeReady(env)) {
      return new Response(agrPublicDoc('Agreement signed', '<main id="main" class="agr-sign"><h1>Agreement signed</h1><p>Payment link will follow. Card details are never collected on this website.</p></main>', nonce), { headers: agrPublicHeaders(nonce) });
    }
    try {
      deal._token = token;
      const checkout = await agrCreateCheckout(env, deal, url.origin);
      return new Response(null, { status: 303, headers: { location: checkout } });
    } catch (err) {
      return new Response(agrPublicDoc('Payment', '<main id="main" class="agr-sign"><h1>Payment could not start</h1><p>' + agrEsc(err.message || 'Stripe Checkout is unavailable.') + '</p></main>', nonce), { status: 502, headers: agrPublicHeaders(nonce) });
    }
  }

  if (action === 'paid' && req.method === 'GET') {
    return new Response(agrPublicDoc('Payment received', '<main id="main" class="agr-sign"><h1>Thank you</h1><p>If Stripe accepted the payment, SouthBridge Media will confirm the subscription from the Stripe webhook. A signed copy of the agreement was emailed to you.</p></main>', nonce), { headers: agrPublicHeaders(nonce) });
  }

  return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
}

async function agreementsWebhookGate(req, env) {
  try {
    await agrEnsure(env);
    const ip = agrIp(req);
    if (!(await agrRateLimit(env, 'webhook', ip, 120, 60 * 1000))) {
      return new Response(JSON.stringify({ ok: false, error: 'Too many requests' }), { status: 429, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    const secret = String(env.STRIPE_WEBHOOK_SECRET || '').trim();
    const header = req.headers.get('stripe-signature') || '';
    if (!header) return new Response(JSON.stringify({ ok: false, error: 'Invalid signature' }), { status: 400, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    if (!secret) return new Response(JSON.stringify({ ok: false, error: 'Stripe is not connected' }), { status: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    return null;
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: 'Webhook unavailable' }), { status: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    agrEnsure, agrSha256, agrFill, agrBuildPdf, agrCreateCommission, agreementsStripeEvent, AGR_PLANS, AGR_CONSENT,
  };
}
