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

    Scenario: An imported character has nothing of the one I had open
        Given I have loaded the sample character
        When I import a valid character file "another-hero.numenera"
        Then the character "Another Hero" should be displayed
        And all of the character's entries and notes are shown
        And none of the sample character's entries are left

    Scenario: Out-of-range values in an imported file are adjusted
        When I import a character file with tier 9
        Then the tier should have been adjusted to "6"

    Scenario: A damaged attack in an imported file is repaired
        When I import a file of "Test Hero" in which an attack has no modifier
        Then the alert should read "Note about “Test Hero”: Missing field 'attacks[0].modifier' - using default value"
        And the character "Test Hero" should be displayed
        And the attack "Test Attack" shows "Modifier: 0"
        When I change my name to "Mended Hero"
        And I reload the page
        Then the character "Mended Hero" should be displayed
        And the attack "Test Attack" shows "Modifier: 0"

    Scenario: A saved character with a damaged attack still opens
        Given my saved character "Test Hero" has an attack without a modifier
        When I reload the page
        Then the character "Test Hero" should be displayed
        And the attack "Test Attack" shows "Modifier: 0"
