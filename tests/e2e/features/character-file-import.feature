Feature: Character File Import
    As a Numenera player
    I want to import character data from a .numenera file
    So that I can backup and restore my characters across devices

    Background:
        Given I am on the character sheet page

    Scenario: Import a character from a file
        Given the character sheet is empty
        When I import a valid character file "test-hero.numenera"
        Then the character "Test Hero" should be displayed
        And all of the character's entries and notes are shown

    Scenario: An imported character is still there next time
        Given the character sheet is empty
        When I import a valid character file "test-hero.numenera"
        And I reload the page
        Then the character "Test Hero" should still be displayed
        And all of the character's entries and notes are shown

    Scenario: An imported character is shown without anything of the one before
        Given I have loaded the sample character
        When I import a valid character file "another-hero.numenera"
        Then the character "Another Hero" should be displayed
        And all of the character's entries and notes are shown
        And none of the sample character's entries are left

    Scenario: Out-of-range values in an imported file are adjusted
        When I import a character file with tier 9
        Then the tier should have been adjusted to "6"

    Scenario: A character with a damaged entry is repaired and opens again next time
        When I import a character file with an attack that has no modifier
        Then the alert should read "Note: Missing field 'attacks[0].modifier' - using default value"
        And the character "Test Hero" should be displayed
        When I reload the page
        Then the character "Test Hero" should still be displayed
