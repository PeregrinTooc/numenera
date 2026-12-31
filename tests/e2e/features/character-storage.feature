Feature: Character Storage and State Management
    As a Numenera player
    I want my character data to persist
    So that I don't lose my work between sessions

    Scenario: Load hard-coded character via load button
        Given I am on the character sheet page
        And the character sheet is empty
        When I add the example character
        Then the character "Kael the Wanderer" should be displayed
        And all of the character's entries and notes are shown

    Scenario: Create new character via new button
        Given I am on the character sheet page
        And a character is currently displayed
        When I start a new character
        Then the character sheet should show empty states
        And all sections should display empty state messages

    Scenario: Character state persists across page reloads
        Given I am on the character sheet page
        When I add the example character
        Then the character should be displayed
        When I reload the page
        Then the same character should still be displayed
        And all of the character's entries and notes are shown

    Scenario: Empty state persists across page reloads after creating new
        Given I am on the character sheet page
        When I start a new character
        And I reload the page
        Then the character sheet should show empty states
        And all sections should display empty state messages
