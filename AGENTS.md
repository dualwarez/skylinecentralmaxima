<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep shared presentation imagery and partner marks in the deck asset map so web, PDF, and PPTX exports stay consistent.
- Keep developer discussion figures in shared deck data so web calculators and static exports stay aligned; mark inferred roles and unspecified salary periods as unconfirmed.
- Keep location maps and destination sources in shared deck data; distinguish brochure travel times and measured road distances to avoid presenting estimates as exact routes.
- Append PPTX footer marks after slide content and normalize exported OOXML references/order before download so logos stay visible and the file validates.
- Renumber slide-local PPTX shape IDs after all content and footer marks are added to prevent duplicate IDs from table-generated shapes.
- Rasterize cropped imagery and category icons in the browser before embedding them in PPTX so offline exports preserve the intended crop and symbols.
- Resolve destination category colors from the global CSS tokens when exporting PPTX so the map palette matches web and PDF.

- Keep regional map imagery free of baked project labels; place the project logo at the shared site pin so web and export markers remain circular.

- Derive map legend counts from shared destination data and resolve distance-layer colors from CSS tokens in PPTX to keep all presentation formats aligned.

- Keep Skyline Projection data and calculations in `src/projection`, independent of the main deck because the supplied thread uses a different working inventory and commercial model.
- Keep the projection route unlinked from the deck and noindex; label it unlisted rather than private because URL knowledge does not restrict access.
- Calculate projection scenarios from proportional usable area with CP payout applied only to CP sales and marketing applied to property sales; round units only for illustrative allocations.

- Keep the CRM at `/` and the deck at `/presentation`; gate CRM, deck and projection through the shared CRM auth provider and `_authenticated` layout so employee login covers every working surface.
- Keep privileged employee administration in server functions that verify the admin role before loading the service-role client; unit booking stays available to admin, manager and sales roles while viewer remains read-only.

- Developer logins (the builder) are not staff: they read no CRM table directly and only call `crm_developer_dashboard()`, which must never return client names, phones, partner names or brokerage.
- Do not call the Lovable AI gateway from the CRM; it spends the owner's credits.
- Tele Callers and Sourcing Managers must never receive a full client number in a list. Read `crm_leads`, `crm_units` and `crm_booking_events` only through `crm_visible_leads()`, `crm_visible_units()` and `crm_visible_booking_events()`; a number is released one at a time by `crm_dial()` and the next only after `crm_finish_call()`.
- CRM look: `src/crm/skin.css` loads after `crm.css`. One sans family, ruled ledgers, no eyebrow labels, no italic accent words, no coloured card tops. React Bits code lives in `src/components/reactbits` with its licence.
- Tele Callers never see units, availability or the presentation. They get Project help: built-in answers in `src/crm/faq.ts`, replaced or extended by the `crm_faqs` table. Never invent a project fact there; unknown ones use status `ask`.
- Closing Managers get hot clients and fixed visits from `crm_closing_clients()`; an untaken client's number stays covered until `crm_take_client()`. The Site Head's Team screen reads `crm_team_details()` and cannot change logins.
- The developer sees sales progress only: units and their status, sold per month. Never add money, enquiries, visits or client details to `crm_developer_dashboard()`.
