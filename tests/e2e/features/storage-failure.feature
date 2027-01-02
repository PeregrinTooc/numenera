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

    Scenario: I am told when my characters cannot be loaded
        Given I change my name to "Test Hero"
        When the app starts again and cannot read my characters
        Then I should be told that my characters could not be loaded
        And no character should be shown

    Scenario: My character is there again after it could not be read once
        Given I change my name to "Test Hero"
        And the app starts again and cannot read my characters
        When I follow the advice to reload
        Then my character sheet shows my name as "Test Hero"

    Scenario: My character is kept where the browser refuses a database
        Given the app starts again in a browser that refuses a database
        And I change my name to "Test Hero"
        When the app starts again in a browser that refuses a database
        Then my character sheet shows my name as "Test Hero"
