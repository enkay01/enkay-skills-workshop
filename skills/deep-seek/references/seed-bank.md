# Seed bank

A seed is a starting point that pushes one agent away from the mid-tail. Build the deck by giving each agent a different combination of axes. These come from two sources:

- Gwern Branwen, "Internet Search Tips": https://gwern.net/search
- Benjamin Hollon, "A Secret Web": https://blog.clew.se/posts/secret-web/

## Source families

Pick one per agent so the swarm does not all read the same kind of page.

- Academic papers and preprints: Google Scholar, arXiv, SSRN, institutional repositories.
- Patents and standards: Google Patents, USPTO, EPO, W3C, IETF RFCs, ISO catalogues.
- Government and legal records: archives, statistical agencies, court records, regulatory filings.
- Books and scanned material: Internet Archive, HathiTrust, Google Books, WorldCat.
- Historical web: Wayback Machine, old forums, mailing list archives, Usenet.
- Code and technical writing: repositories, release notes, issue trackers, commit history.
- Practitioner writing: personal blogs, conference talks, newsletters, link blogs.
- Adjacent fields: the same problem studied in another discipline.

## Search tactics from Gwern

Give each agent one or two tactics.

- Quote the exact title, then delete the subtitle or trailing words. Titles are often misremembered at the end.
- Search author surname plus year, or just the author.
- Use date ranges around the likely publication window, about four years either side.
- Split a title at a colon or odd punctuation and search the halves separately.
- Try alternate spellings, British and American forms, and old technical terms.
- Search chunks of a URL with dates and the domain stripped out.
- Use citation chaining: find what a paper cites and what cites it. Look for replications and criticisms.
- Look for the book or proceedings volume when a paper seems missing. ISBN records often surface what journal indexes miss.
- Check the Internet Archive for dead links and scanned copies.
- Use negation and OR groups to cut large result sets down.
- Follow the `[PDF]` and `[HTML]` links on Scholar results instead of stopping at the landing page.
- Use the verbatim search mode when the engine rewrites the query.

## Independent engines from Hollon

Give different agents different indexes. Many alternative engines reuse the big indexes underneath.

- Marginalia: https://marginalia-search.com/
- Clew: https://clew.se/
- Wiby: https://wiby.me/
- Mojeek: https://www.mojeek.com/
- Stract: https://stract.com/
- Lieu: https://lieu.cblgh.org/
- Mwmbl: https://mwmbl.org/
- Search My Site: https://searchmysite.net/
- Unobtanium: https://unobtanium.rocks/
- YaCy: https://yacy.net/
- PeARS: https://pearsproject.org/

## The link graph from Hollon

Personal sites link to each other. Use those links as a discovery route.

- Blogrolls: start from a personal site and read the sites it links to.
- Webrings: IndieWeb Webring, Fediring, Polyring.
- Link blogs and weekly roundups: posts that collect interesting links.
- RSS and Atom feeds: subscribe to a source and follow its archive.
- Machine-readable blogrolls: OPML files published on personal sites.
- IndieMap: https://indiemap.org/ maps links between independent sites.
- Artemis Link Graph: https://artemis.jamesg.blog/ shows when sites you follow link to a page.

## Context axes

Use these when a source family alone is too broad.

- A named document, author or dataset the user already trusts.
- A specific era, such as pre-2010 practice or the years around a standard's release.
- A non-English source or another country's regulator.
- An adjacent field that solved a similar problem.
- A named critic, skeptic or failed project.
- A constraint such as "find a primary source", "find a number", or "find a source none of the top ten results cite".

## Stance axes

- The strongest case against the consensus.
- Documented failures, postmortems and retractions.
- The original method before it was simplified for popular writing.
- What practitioners did before the current tool existed.
- The best argument for the answer the baseline rejects.
