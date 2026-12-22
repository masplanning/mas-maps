// ============================================================
// PANEL TEXT + WALK DETAILS
// ============================================================
//
// All the words shown in the side panel live here, so they can
// be edited without touching any map code.
//
// - Keep the quotation marks around each piece of text.
// - To add another summary paragraph, add another line in the
//   "summary" list (each one ends with a comma).
// - Lines starting with // are notes and are not shown.
// ============================================================

window.CAM_CONTENT = {

    organization: "Municipal Art Society of New York",
    organizationShort: "MAS",

    // Logo at the top of the panel (files live in /images at the
    // top of the repo). Set logoLink to "" for no link.
    logo: "../../images/MAS-Full-BY.svg",
    logoLink: "https://www.mas.org/",

    eyebrow: "Livable Neighborhoods Program 2026",

    title: "Elmhurst & Jackson Heights Cultural Asset Map",

    summary: [
        "The Municipal Art Society of New York (MAS) is thrilled to present the culmination of our cultural asset mapping workshop in Jackson Heights and Elmhurst, Queens, the location of the northern terminus of the proposed Interborough Express (IBX). In partnership with Council Member Shekar Krishnan’s office, we gathered thirty participants at P.S. 69 for a one-day program. Community members took part in introductory presentations from the IBX team, followed by discussions and field exercises facilitated by Dr. Gabrielle Bendiner-Viani of Buscada, convening later in the day to discuss and document findings.",
        "The following pages are feedback from community members who have shared their most critical places and meaningful stories from their neighborhoods. Workshop participants live, work, or have a strong connection to Jackson Heights and Elmhurst, including local organizers, community board members, cultural stewards, and people invested in the future of these neighborhoods. As MAS develops recommendations to integrate cultural asset mapping into land use decisions, the workshop provided an opportunity to introduce residents to the methodology and explore its application in a real-world planning context.",
        "This workshop was done as part of MAS’s Livable Neighborhoods Program (LNP). Since 2007, LNP works annually with a cohort of community advocates—such as organizers, community board members, and other local leaders—to support developing the knowledge and tools needed to participate effectively in public review processes. Funding was provided through our Enduring Culture Initiative (ECI) by the Mellon Foundation, the New York Community Trust, and the J.M. Kaplan Fund."
    ],

    // Small line shown under the summary ("" to hide)
    sponsor: "",

    // Headings in the panel
    headings: {
        walks: "Explore by walk",
        categories: "Asset types",
        list: "All assets",
        searchPlaceholder: "Search assets",
        quotes: "Community voices",
        readMore: "Read more",
        readLess: "Read less"
    },

    // Map layer names (the on/off switches in the panel)
    layers: {
        heading: "Map layers",
        walkRoutes: "Walk routes",
        ibx: "IBX line & stations"
    },

    // Shown when someone clicks the IBX line on the map.
    // TODO: confirm or edit the description.
    ibx: {
        name: "Interborough Express (IBX)",
        routeLabel: "Future Interborough Express (IBX) Route",   // along the line
        terminusStation: "Roosevelt Avenue",                     // name in the station data
        terminusLabel: "Roosevelt Ave\nIBX Terminus",            // \n starts a new line
        description: "Proposed light rail line connecting Brooklyn and Queens, ending at Roosevelt Avenue in Elmhurst / Jackson Heights."
    },

    // Shown at the bottom of the panel
    credits: "Map: Municipal Art Society of New York, Livable Neighborhoods Program.",


    // --------------------------------------------------------
    // WALKS
    // "number" matches the route file (1 = data/walk-1.geojson).
    // "letter" is what the map shows instead of the number.
    // "stops" lists the walk's main stops, using each place's
    // OBJECTID in data/cultural-assets.geojson. They are
    // highlighted when someone picks the walk.
    // Leave name, theme or date as "" to hide it.
    // --------------------------------------------------------

    walks: [

        // Jahn's, Little Colombia, A.R.T., Terraza 7, Queens Senior Care Center,
        // Queens Public Library, Elmhurst Hospital, Moore Homestead Playground, Little Thailand Way
        {
            number: 1, letter: "A", name: "Walk A route", theme: "", date: "October 24, 2026",
            stops: [68, 9, 53, 85, 94, 51, 45, 38, 10]
        },

        // Queens Public Library, Old St. James Church, Little Manila, Ready Penny Inn,
        // Wat Buddha Thai Thavorn Vanaram, Diversity Plaza, Librería El Barco de Papel, Little Thailand Way
        {
            number: 2, letter: "B", name: "Walk B route", theme: "", date: "October 24, 2026",
            stops: [51, 23, 92, 78, 26, 34, 63, 10]
        },

        // Terraza 7, Diversity Plaza, Post Office, Elmhurst Hospital, G Mart,
        // 37th Ave Vendors, 82nd Street Commercial District
        {
            number: 3, letter: "C", name: "Walk C route", theme: "", date: "October 24, 2026",
            stops: [85, 34, 52, 45, 60, 93, 91]
        },

        // Terraza 7, Espresso 77, Travers Park, Moore Homestead Playground,
        // Community United Methodist Church and Scrabble Sign
        {
            number: 4, letter: "D", name: "Walk D route", theme: "", date: "October 24, 2026",
            stops: [85, 5, 39, 38, 18]
        },

        // Terraza 7, Little Manila, Librería El Barco de Papel, Dunningham Triangle,
        // 82nd Street Commercial District, The Chateau, The Towers, 34th Avenue Open Street,
        // 78th Street Playstreet, Community United Methodist Church and Scrabble Sign
        {
            number: 5, letter: "E", name: "Walk E route", theme: "", date: "October 24, 2026",
            stops: [85, 92, 63, 35, 91, 32, 33, 43, 44, 18]
        }
    ]
};
