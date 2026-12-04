COMMONS = "commons-dining-hall"
MARKETPLACE = "market-place"

MEAL_PERIODS = {
    "breakfast": 10,
    "brunch": 13,
    "lunch": 25,
    "dinner": 16,
    "all-day": 4,
}

# These are the menu periods the dining service publishes for each hall.
LOCATION_MEALS = {
    COMMONS: tuple(MEAL_PERIODS),
    MARKETPLACE: ("breakfast", "lunch", "dinner"),
}

STATIONS = {
    COMMONS: {
        131770: "Ignite",
        131797: "Simmer & Thyme",
        131794: "One World Kitchen",
        131791: "Savory Stack",
        131773: "Savor & Spice",
        131788: "Piazza",
        131782: "True Balance",
        131767: "Greens & Grains",
        131779: "Root",
        131785: "Foodie Fest",
        131776: "Confectionary",
        131800: "TB Smoothies",
    },
    MARKETPLACE: {
        291624: "Grill",
        291627: "Salad Bar",
        291630: "True Balance",
        291633: "Deli",
        297974: "Daycare",
    },
}
