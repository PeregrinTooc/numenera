Feature: Recovery Rolls and Damage Tracking
  As a Numenera player
  I want to track my recovery rolls and damage status
  So I can manage my character's health and recovery options

  Background:
    Given I am on the character sheet page

  Scenario: Edit recovery modifier
    When I change my recovery modifier to 5
    Then I should see "1d6 + 5" in the recovery section

  Scenario: Ticking a recovery roll persists after reload
    When I click the "Action" recovery checkbox
    And I reload the page
    Then the "Action" recovery checkbox should be checked

  Scenario: Selecting a damage status persists after reload
    When I select the "Impaired" damage status
    And I reload the page
    Then the "Impaired" radio button should be selected
