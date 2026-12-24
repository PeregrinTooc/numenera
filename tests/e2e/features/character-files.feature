Feature: Files for several characters
    As a Numenera player with several characters
    I want files to add to my characters and to hold all of them
    So that I can back them up and take them to another device

    Background:
        Given I have the characters "Kael" and "Mira"
        And "Kael" is open

    # Importing one character

    Scenario: A character I do not have yet is added
        When I import a character file for "Test Hero"
        Then the character "Test Hero" should be displayed
        When I open my characters
        Then my characters are listed as "Kael", "Mira" and "Test Hero"

    Scenario: A name I already have asks what to do
        When I import a character file for "Mira" with tier 5
        Then I am asked whether to replace "Mira" or add a copy

    Scenario: Replacing continues the character's history
        Given "Mira" has a history of 2 versions
        When I import a character file for "Mira" with tier 5
        And I choose to replace "Mira"
        And my edits have settled into a version
        Then my character sheet shows my tier as 5
        And the navigator shows version 3 of 3
        When I open my characters
        Then my characters are listed as "Kael" and "Mira"

    Scenario: Adding a copy leaves my character alone
        Given "Mira" is a tier 1 character
        When I import a character file for "Mira" with tier 5
        And I choose to add a copy
        Then my character sheet shows my tier as 5
        And I have 2 characters named "Mira", of tier 1 and tier 5

    Scenario: Escape imports nothing
        When I import a character file for "Mira" with tier 5
        And I press the Escape key
        Then the character "Kael" should be displayed
        And I have 1 character named "Mira"

    Scenario: A replacement that cannot be saved leaves my character as it was
        Given "Mira" is a tier 1 character
        And the browser storage is full
        When I import a character file for "Mira" with tier 5
        And I choose to replace "Mira"
        Then my character sheet shows my tier as 1
        When the browser storage works again
        And I switch to "Kael"
        And I switch to "Mira"
        Then my character sheet shows my tier as 1

    # Exporting one character

    # Only a desktop browser lets the app write into a file it remembers.
    @desktop-only
    Scenario: Quick Export never writes one character into another's file
        Given my browser supports File System Access API
        And I have exported "Kael" to "kael.numenera"
        When I switch to "Mira"
        Then I should see an "Export" button
        And I should not see a "Quick Export" button
        When I switch to "Kael"
        And I click the Quick Export button
        Then "kael.numenera" holds "Kael"

    # All characters in one file

    Scenario: All my characters come back from one file on another device
        Given "Mira" has a portrait
        When I export all my characters
        And I import that file on another device
        Then my characters there include "Kael" and "Mira"
        And "Mira" has the portrait there

    Scenario: The file has the change that the browser has no room for
        Given the browser storage is full
        When I change my tier to 4
        And I export all my characters
        Then that file holds "Kael" with tier 4

    Scenario: Only the names I already have are asked about
        Given I have a file holding the characters "Mira" and "Test Hero"
        When I import that file
        Then I am asked whether to replace "Mira" or add a copy
        When I choose to replace "Mira"
        And I open my characters
        Then my characters are listed as "Kael", "Mira" and "Test Hero"

    Scenario: Escape imports nothing from a file with several characters
        Given "Mira" is a tier 1 "Clever" "Nano" who "Talks to Machines"
        And I have a file holding the characters "Mira" and "Test Hero"
        When I import that file
        And I press the Escape key
        Then the character "Kael" should be displayed
        When I open my characters
        Then my characters are listed as "Kael" and "Mira"
        And "Mira" is described as "Tier 1 Clever Nano who Talks to Machines"
