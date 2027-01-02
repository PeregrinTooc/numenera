Feature: Conflicting Changes in Two Tabs
    As a user with my character open in two tabs
    I want to be warned when both change it
    So that one tab does not silently overwrite the other

    Background:
        Given my character has the cyphers "Detonation (Cell)" and "Stim (Injector)"
        And my character is open in another tab

    Scenario: A newer version from another tab is offered while I have changed nothing
        When a name change to "Elsewhere" is recorded in the other tab
        Then I am offered the newer version
        And I am not warned about conflicting changes

    Scenario: Changing a card warns me when the other tab records a change
        When I discard "Detonation (Cell)"
        And a name change to "Elsewhere" is recorded in the other tab
        Then I am warned about conflicting changes

    Scenario: Undoing my change leaves nothing to conflict with
        When I change my name to "Mine"
        And I undo with Ctrl+Z
        And a name change to "Elsewhere" is recorded in the other tab
        Then I am offered the newer version
        And I am not warned about conflicting changes

    Scenario: Changing an old version warns me, although an earlier change was just recorded
        Given I change my name to "Recorded"
        And my edits have settled into a version
        And I change my name to "Still waiting"
        And I go to version 1
        When I change my name to "From the old version"
        And a name change to "Elsewhere" is recorded in the other tab
        Then I am warned about conflicting changes

    Scenario: A change made in the other tab just before it is closed is offered
        When the other tab is closed after a name change to "Elsewhere" that is not recorded yet
        Then I am offered the newer version
        And I am not warned about conflicting changes

    Scenario: Changing something after ignoring the change of a closed tab warns me
        Given the other tab is closed after a name change to "Elsewhere" that is not recorded yet
        And I am offered the newer version
        When I change my name to "Mine"
        Then I am warned about conflicting changes

    Scenario: Coming back to a page the browser kept shows what the other tab changed meanwhile
        Given I leave the app and the browser keeps its page
        And a name change to "Elsewhere" is recorded in the other tab
        When I come back to the page it kept
        Then the character "Elsewhere" should be displayed

    Scenario: Coming back to a page the browser kept leaves my own last change in the history
        Given I change my name to "Mine"
        And I leave the app and the browser keeps its page
        And a name change to "Elsewhere" is recorded in the other tab
        When I come back to the page it kept
        Then the character "Elsewhere" should be displayed
        When I go to version 4
        Then the character "Mine" should be displayed
