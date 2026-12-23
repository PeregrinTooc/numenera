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
