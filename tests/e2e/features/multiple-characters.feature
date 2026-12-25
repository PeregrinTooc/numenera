Feature: Keeping several characters
    As a Numenera player
    I want to keep several characters and switch between them
    So that starting one never costs me another

    Background:
        Given I have the characters "Kael" and "Mira"
        And "Kael" is open

    # The list

    Scenario: The list shows who my characters are and which one is open
        Given "Mira" is a tier 1 "Clever" "Nano" who "Talks to Machines"
        When I open my characters
        Then my characters are listed as "Kael" and "Mira"
        And "Kael" is marked as open
        And "Mira" is described as "Tier 1 Clever Nano who Talks to Machines"

    Scenario: A character without a name can still be told apart
        When I start a new character
        And I open my characters
        Then my characters are listed as "Kael", "Mira" and "Unnamed character"

    # Upgrading

    Scenario: The character I had before is the first in my list
        Given I last used the app when it kept a single character, "Veteran", with 3 versions
        When I open the app
        Then the character "Veteran" should be displayed
        And the navigator shows version 3 of 3
        When I open my characters
        Then my only character is "Veteran"

    # Switching

    Scenario: Switching shows the other character
        When I switch to "Mira"
        Then the character "Mira" should be displayed

    Scenario: A change made just before switching is kept
        When I change my tier to 4
        And I switch to "Mira"
        And I switch to "Kael"
        Then my character sheet shows my tier as 4

    Scenario: Each character has a history of its own
        Given "Kael" has a history of 3 versions
        And "Mira" has a history of 2 versions
        When I switch to "Mira"
        Then the navigator shows version 2 of 2
        When I switch to "Kael"
        Then the navigator shows version 3 of 3

    Scenario: Undo never reaches into the character I came from
        When I change my tier to 4
        And I switch to "Mira"
        And I undo with Ctrl+Z
        Then the character "Mira" should be displayed
        When I switch to "Kael"
        Then my character sheet shows my tier as 4

    Scenario: Switching away from an old version leaves it
        Given "Kael" has a history of 3 versions
        When I go to version 1
        And I switch to "Mira"
        Then I am not warned about an old version
        When I switch to "Kael"
        Then I am on the latest version

    Scenario: A change that cannot be saved keeps me on the character
        Given the browser storage is full
        When I change my name to "Kael the Bold"
        And I try to switch to "Mira"
        Then the save indicator should report that storage is full
        And the character "Kael the Bold" should be displayed
        When the browser storage works again
        And I switch to "Mira"
        And I switch to "Kael the Bold"
        Then the character "Kael the Bold" should be displayed

    Scenario: The character I used last opens next time
        When I switch to "Mira"
        And I reopen the app
        Then the character "Mira" should be displayed

    Scenario: My layout stays the same whichever character is open
        Given I have customized the layout
        When I switch to "Mira"
        Then the "Cyphers" section should appear before the "Abilities" section

    # Adding

    Scenario: A new character joins the others
        Given "Kael" has a history of 3 versions
        When I start a new character
        Then the character sheet should show empty states
        And the navigator is hidden
        When I switch to "Kael"
        Then the character "Kael" should be displayed

    Scenario: The example character joins the others
        When I add the example character
        Then the character "Kael the Wanderer" should be displayed
        When I open my characters
        Then my characters are listed as "Kael", "Kael the Wanderer" and "Mira"

    # Two tabs

    Scenario: Two tabs can show different characters
        Given "Mira" is open in another tab
        When I reload the page
        Then the character "Kael" should be displayed

    Scenario: Changes to different characters do not conflict
        Given "Mira" is open in another tab
        When I change my tier to 4
        And a name change to "Mira Voss" is recorded in the other tab
        Then I am not warned about conflicting changes
        And I am not offered a newer version
