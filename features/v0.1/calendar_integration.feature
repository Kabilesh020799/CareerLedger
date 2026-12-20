Feature: Calendar integration
  Scenario: Review milestones on a calendar
    Given I have upcoming deadlines or interview milestones
    When I open the Calendar page
    Then I see them in a navigable month calendar
    And I can open the related application

  Scenario Outline: Add an item from a calendar date
    When I select a date in the calendar
    And I add a valid <type> with a title and start time
    Then the item is saved for my account
    And it appears on the selected date and in calendar exports
    And I may link an application I can edit

    Examples:
      | type     |
      | task     |
      | event    |
      | reminder |

  Scenario: Schedule an interview under an application
    Given I own an application
    When I add an event with a title and start time in that application's schedule
    Then the event should appear in that application's schedule
    And it should appear on the Calendar page on its start date
    And it should be included in calendar exports
    And other applications' schedules should not show it

  Scenario: Reject an application schedule item without required details
    Given I own an application
    When I add a schedule item without a title or start time
    Then I should see a validation error
    And no calendar item should be created

  Scenario: Remove a scheduled item with its application
    Given I own an application with a scheduled event
    When I delete that application
    Then its scheduled event should no longer appear in my calendar

  Scenario: Download a calendar snapshot
    Given I am signed in
    When I export my calendar
    Then open deadlines and interview milestones are downloaded as an iCalendar file

  Scenario: Subscribe from a calendar client
    When I create a calendar subscription
    Then a private high-entropy feed URL is shown once
    And the application stores only a hash of its token

  Scenario: Rotate or revoke a calendar subscription
    Given I have an active calendar subscription
    When I replace or revoke it
    Then the old feed URL no longer returns calendar data

  Scenario: Keep calendar feeds private
    When an unknown or revoked feed token is requested
    Then the application returns a non-disclosing not-found response
