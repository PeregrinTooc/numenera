Feature: Continuing from an Old Version
    As a user who went back to an old version of my character
    I want my edits to continue from that version
    So that I can undo too far or change my mind without losing anything

    Background:
        Given my character has no history yet

    Scenario: An edit to an old version stays on screen once it is recorded
        Given my character has a history of 3 versions
        And I go to version 1
        When I change my name to "Time Traveler"
        And my edits have settled into a version
        Then my character sheet shows my name as "Time Traveler"
        When I open my character again
        Then my character sheet shows my name as "Time Traveler"
        And the navigator shows version 4 of 4

    Scenario: Editing an old version tells me I am continuing from it
        Given my character has a history of 3 versions
        And I go to version 1
        When I change my name to "Time Traveler"
        Then I am told that I am continuing from version 1
        And I am not warned about an old version
        And I can import a character
        When my edits have settled into a version
        Then I am told that I am continuing from version 1
        When I dismiss the notice
        Then I am not told that I am continuing from an old version

    Scenario: Changing a card of an old version continues from it as well
        Given my character has a history of 3 versions
        And I go to version 1
        When I start a new cypher
        And I set its name to "Test Cypher"
        And I set its level to "1d6"
        And I set its effect to "Test effect"
        And I save the card
        Then I am told that I am continuing from version 1
        When my edits have settled into a version
        Then my character carries 1 cyphers
        And the navigator shows version 4 of 4

    Scenario: Moving to another version ends the notice
        Given my character has a history of 3 versions
        And I go to version 1
        And I change my name to "Time Traveler"
        When I step back to the previous version
        Then I am not told that I am continuing from an old version
        And I am warned that I am viewing an old version

    Scenario: Undoing the edit returns me to the old version
        Given my character has a history of 3 versions
        And I go to version 1
        And I change my name to "Time Traveler"
        When I undo with Ctrl+Z
        Then the navigator shows version 1 of 3
        And I see my character as it was in version 1
        And I am warned that I am viewing an old version
        And I am not told that I am continuing from an old version
        When I redo with Ctrl+Y
        Then my character sheet shows my name as "Time Traveler"
        And I am told that I am continuing from version 1

    Scenario: Undoing the edit keeps my latest version
        Given my character has a history of 3 versions
        And I go to version 1
        And I change my name to "Time Traveler"
        When I undo with Ctrl+Z
        And I open my character again
        Then the navigator shows version 3 of 3
        And I see my character as it was in version 3

    Scenario: Editing an old version keeps edits I had not yet recorded
        Given my character has a history of 3 versions
        And I change my name to "Unrecorded Edit"
        And I go to version 1
        When I change my name to "Time Traveler"
        Then the navigator shows version 4 of 4
        When my edits have settled into a version
        Then the navigator shows version 5 of 5
        And my character sheet shows my name as "Time Traveler"
        When I step back to the previous version
        Then my character sheet shows my name as "Unrecorded Edit"
