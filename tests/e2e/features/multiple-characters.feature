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

    Scenario: A version restored on a full storage is saved before I switch
        Given "Kael" has a history of 3 versions
        And the browser storage is full
        When I go to version 1
        And I restore this version
        And the browser storage works again
        And I switch to "Mira"
        And I switch to "Kael"
        Then my character sheet shows my Shins as 49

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

    # Deleting

    Scenario: Deleting a character takes it off the list
        When I delete "Mira"
        And I confirm deleting the character
        Then my only character is "Kael"
        When I reload the page
        And I open my characters
        Then my only character is "Kael"

    Scenario: Thinking better of deleting keeps the character
        When I delete "Mira"
        And I decide against deleting the character
        Then my characters are listed as "Kael" and "Mira"

    Scenario: Exporting and deleting in one go
        When I delete "Mira"
        Then I can choose between "Delete", "Export, then delete" and "Cancel"
        When I choose to export and then delete the character
        Then a file named like "mira" should be downloaded
        And my only character is "Kael"

    Scenario: Deleting the open character opens the first in the list
        Given I also have the character "Zed"
        When I switch to "Mira"
        And I delete "Mira"
        And I confirm deleting the character
        Then the character "Kael" should be displayed

    Scenario: Deleting my last character leaves me a blank one
        Given I have deleted "Mira"
        When I delete "Kael"
        And I confirm deleting the character
        Then the character sheet should show empty states

    Scenario: A character that cannot be deleted stays as it was
        Given "Kael" has a history of 3 versions
        And the browser cannot delete characters
        When I change my tier to 4
        And I delete "Kael"
        And I confirm deleting the character
        Then I am told that the character was not deleted
        And the character "Kael" should be displayed
        When I switch to "Mira"
        And I switch to "Kael"
        Then my character sheet shows my tier as 4
        And the navigator shows version 4 of 4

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

    Scenario: A character deleted in another tab leaves this one
        Given "Mira" is open in another tab
        When "Kael" is deleted in the other tab
        Then I am told that "Kael" was deleted
        And the character "Mira" should be displayed

    Scenario: A question I am asked stays when the open character is deleted in another tab
        Given I also have the character "Zed"
        And "Mira" is open in another tab
        When I delete "Zed"
        And "Kael" is deleted in the other tab
        Then I am told that "Kael" was deleted
        When I press the Escape key
        Then my characters are listed as "Mira" and "Zed"

    Scenario: A question about a character goes when that is deleted in another tab
        Given I also have the character "Zed"
        And "Mira" is open in another tab
        When I delete "Zed"
        And "Zed" is deleted in the other tab
        Then I am no longer asked whether to delete a character
        And my characters are listed as "Kael" and "Mira"

    Scenario: Going back to a page whose character was deleted meanwhile
        Given "Mira" is open in another tab
        When I leave the app for another page
        And "Kael" is deleted in the other tab
        And I go back to the app
        Then I am told that "Kael" was deleted
        And the character "Mira" should be displayed

    Scenario: Exporting and deleting in another tab includes what I just changed here
        Given "Mira" is open in another tab
        When I change my tier to 4
        And "Kael" is exported and then deleted in the other tab
        Then the file downloaded there holds "Kael" with tier 4

    Scenario: Exporting and deleting in a window next to this one includes text I was still typing
        Given "Mira" is open in another tab
        When I click my notes
        And I type "Met Mira" in my notes
        And "Kael" is exported and then deleted in a window next to this one
        Then the file downloaded there holds the notes "Met Mira"

    # Damaged data

    Scenario: A damaged character does not take the others with it
        Given the stored data of "Mira" is the unreadable text "garbled save"
        When I reload the page
        Then the character "Kael" should be displayed
        And I should be asked what to do with the unreadable character
        And the kept unreadable data should be "garbled save"

    Scenario: Two damaged characters are both kept
        Given the stored data of "Kael" is the unreadable text "garbled Kael"
        And the stored data of "Mira" is the unreadable text "garbled Mira"
        When I reload the page
        And I download the unreadable character
        Then the downloaded file should contain exactly "garbled Kael"
        When I download the unreadable character
        Then the downloaded file should contain exactly "garbled Mira"
