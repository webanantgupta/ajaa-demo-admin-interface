/** The user manual: what each screen is for and how to do the everyday jobs. */
export interface ManualSection {
  id: string;
  title: string;
  group: string;
  summary: string;
  /** The admin screen this section describes. */
  path?: string;
  /** The page of the website it changes. */
  sitePath?: string;
  steps?: string[];
  tips?: string[];
}

export const MANUAL: ManualSection[] = [
  {
    id: 'sign-in',
    group: 'Getting started',
    title: 'Signing in',
    summary: 'There are no passwords. You type your email address, receive a 6-digit code and enter it. Only people added under Users can sign in.',
    steps: [
      'Type the part of your address before the @ and choose the rest on the right, or type the full address.',
      'Accept the Terms of Use and Privacy Policy and press Send code.',
      'Type the 6 digits from the email. A code works once, for 10 minutes.',
    ],
    tips: ['Never share a code: nobody from the company will ask for it.', 'You are signed out after 30 minutes without activity.'],
  },
  {
    id: 'leads',
    group: 'Enquiries',
    title: 'Following up leads',
    summary: 'Every enquiry sent on the website is here, newest first. When the same mobile number enquires again within 24 hours, it is added to the same lead.',
    path: '/leads',
    steps: [
      'Open a lead to see what the visitor asked, which property it was about and where they came from.',
      'Choose an Owner, so everyone knows who follows it up.',
      'Move the Status along: New, Contacted, Qualified, Site visit scheduled, Negotiation, then Booked or Lost.',
      'Write a note after each call. Notes and changes stay on the timeline.',
    ],
    tips: [
      'Sales users see only the leads assigned to them.',
      'Export CSV downloads the leads that match your current filters.',
      'If the website cannot reach this system, the visitor is offered WhatsApp instead. Those enquiries arrive on the office WhatsApp and do not appear here.',
    ],
  },
  {
    id: 'campaigns',
    group: 'Enquiries',
    title: 'Campaign links',
    summary: 'Make one link per advert or channel. Visits, calls and leads from each link are counted separately.',
    path: '/campaigns',
    steps: ['Press New campaign and give it a name, a source (e.g. instagram) and a medium (e.g. social).', 'Copy the link and use it in the advert.', 'Come back to compare the results.'],
  },
  {
    id: 'property',
    group: 'Properties',
    title: 'Adding a property',
    summary: 'A property has a card in the listings, a pin on the map and a page of its own.',
    path: '/content/project',
    sitePath: '/properties',
    steps: [
      'Press New property and fill in the name, type, status, locality, configuration, size and price.',
      'Choose the main photo, then add more photos. Upload real photos of the project.',
      'Enter the UP RERA registration number. The RERA badge appears on the website only when it is filled in.',
      'Press Save draft, then Preview to see it on the website. Only people with the link can see a draft.',
      'Press Publish. The website is rebuilt and shows the property within a few minutes.',
    ],
    tips: [
      'The starting price is in lakh: type 78 for ₹78 lakh and 245 for ₹2.45 crore.',
      'For the map pin, right-click the place in Google Maps and copy the two numbers.',
      'The home page shows the first six properties marked Featured. Change the order in the list.',
      'If a property is sold out, Archive it. You can restore it later.',
    ],
  },
  {
    id: 'places',
    group: 'Properties',
    title: 'Cities, localities, developers and amenities',
    summary: 'These lists fill the choices on a property and the filters on the website. Add a locality to its city first, then choose it on the property.',
    path: '/content/locality',
    tips: ['Something a live property uses cannot be taken offline. Change the property first.', 'Each amenity has an icon, shown on the property page. Leave it on Automatic to let the website choose one from the name.', 'The photo credits of the city photos are required by their licences. Remove a credit only when you replace the photo.'],
  },
  {
    id: 'filters',
    group: 'Properties',
    title: 'Budget filter and home page goals',
    summary: 'The names of the property types, the budget ranges in the search, and the five “What brings you home?” panels.',
    path: '/content/listing_settings',
    sitePath: '/',
  },
  {
    id: 'pages',
    group: 'Website',
    title: 'Changing text and photos on a page',
    summary: 'Each page of the website is listed under Pages. The headings, text, buttons and photos of every section can be changed.',
    path: '/content/home_page',
    sitePath: '/',
    steps: ['Open the page and change the text.', 'Press Save draft. The website does not change yet.', 'Press Preview to check it, then Publish.'],
    tips: ['{company}, {short}, {tagline}, {phone}, {email} and {address} are replaced with the values from Site settings.', 'History, inside every page, brings back an older version.'],
  },
  {
    id: 'legal',
    group: 'Website',
    title: 'Privacy Policy and Terms & Conditions',
    summary: 'Both pages are made of sections. You can add, edit, reorder and delete them; the website numbers them. The links are at the bottom of every page.',
    path: '/content/privacy_page',
    sitePath: '/privacy-policy',
    steps: ['Open Privacy Policy or Terms & Conditions under Pages.', 'Change a section, press Add section for a new one, or use the bin to delete one.', 'Change the Last updated date.', 'Press Save draft, check the Preview, then Publish.'],
    tips: ['Link text in the footer: leave it empty to hide the link.', 'Ask a lawyer to check important changes before you publish them.'],
  },
  {
    id: 'settings',
    group: 'Website',
    title: 'Phone number, address and hours',
    summary: 'Site settings hold the contact details used by every call button, WhatsApp link, the footer and the Contact page.',
    path: '/content/site_settings',
    sitePath: '/contact',
    tips: ['Check the WhatsApp number twice: it needs the country code, without + or spaces.', 'More than one number or office? Use Add phone number and Add office address. The call buttons keep using the main number.', 'To get website enquiries by email, fill in “Send enquiries to this email” and publish. That address is never shown on the website.'],
  },
  {
    id: 'media',
    group: 'Website',
    title: 'Photos',
    summary: 'All uploaded photos. They are resized for phones automatically.',
    path: '/media',
    tips: ['Write a short description (alt text) for every photo. Google and screen readers use it.', 'Use photos you own or have permission to use.'],
  },
  {
    id: 'publishing',
    group: 'Website',
    title: 'When does a change go live?',
    summary: 'Each publish starts a new build of the website. Publishing shows whether it worked. If a build fails, the website stays as it was.',
    path: '/publishing',
  },
  {
    id: 'seo',
    group: 'Website',
    title: 'Being found on Google',
    summary: 'SEO health lists every page with its title and description as Google may show it, and what to improve.',
    path: '/seo',
  },
  {
    id: 'analytics',
    group: 'Reports',
    title: 'Website analytics',
    summary: 'How many people visit, where they come from, which properties they look at and how many send an enquiry. It uses no cookies and stores no IP addresses.',
    path: '/analytics',
    tips: ['Visitors whose browser asks not to be tracked are not counted, so real numbers are a little higher.'],
  },
  {
    id: 'users',
    group: 'Administration',
    title: 'Adding people',
    summary: 'Give each person their own account with only the role they need.',
    path: '/users',
    steps: ['Press Add user, and enter their name and email address.', 'Choose a role. Roles & permissions shows what each one may do.', 'They sign in with a code sent to that address.'],
    tips: ['When someone leaves, disable their account the same day. Their leads and history stay.'],
  },
];
