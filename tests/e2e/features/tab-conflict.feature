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

    Scenario: A newer version is offered when I go back to a page that missed it
        When I leave the app for another page
        And a version with the name "Elsewhere" is recorded in the other tab meanwhile
        And I go back to the app
        Then I am offered the newer version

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

    Scenario: An import that replaces my character counts as a change of mine
        When I import a character file for "Kael the Wanderer" with tier 5
        And I choose to replace "Kael the Wanderer"
        And a name change to "Elsewhere" is recorded in the other tab
        Then I am warned about conflicting changes
