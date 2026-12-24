Feature: Storage failure is reported
    As a Numenera player
    I want to be told when my changes cannot be saved
    So that I do not believe an edit is safe when it will be lost on reload

    Background:
        Given I am on the character sheet page

    Scenario: A full storage is reported after an edit
        Given the browser storage is full
        When I change my name to "Test Hero"
        Then the save indicator should report that storage is full

    Scenario: Any other write failure is reported as a failed save
        Given writing to the browser storage fails
        When I change my name to "Test Hero"
        Then the save indicator should report that changes could not be saved

    Scenario: The last successful save time is not shown while saving fails
        Given I change my name to "First Hero"
        And the save indicator should contain "Last saved:"
        And the browser storage is full
        When I change my name to "Second Hero"
        Then the save indicator should report that storage is full
        And the save indicator should not contain "Last saved:"

    Scenario: The report disappears once saving works again
        Given the browser storage is full
        And I change my name to "Test Hero"
        And the save indicator should report that storage is full
        When the browser storage works again
        And I change my name to "Recovered Hero"
        Then the save indicator should contain "Last saved:"
        And the save indicator should not report a storage problem

    Scenario: Adding a card on a full storage is reported
        Given the browser storage is full
        When I start a new cypher
        And I set its name to "Fire Bomb"
        And I set its level to "1d6+2"
        And I set its effect to "Explodes in a short range"
        And I save the card
        Then the save indicator should report that storage is full

    Scenario: The report does not cover the card controls
        Given the browser storage is full
        When I change my name to "Test Hero"
        Then the save indicator should report that storage is full
        And the save indicator should be inside the viewport

    Scenario: A version that cannot be restored is reported, and stays on screen
        Given my character has a history of 3 versions
        And the browser cannot record versions
        When I go to version 1
        And I try to restore this version
        Then I am told that the version could not be restored
        And the navigator shows version 1 of 3
        And I can restore this version
