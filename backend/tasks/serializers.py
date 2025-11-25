from rest_framework import serializers

class TaskInputSerializer(serializers.Serializer):
    id = serializers.CharField(required=False, allow_blank=True)
    title = serializers.CharField(max_length=255)
    due_date = serializers.DateField()
    estimated_hours = serializers.FloatField(min_value=0.1)
    importance = serializers.IntegerField(min_value=1, max_value=10)
    dependencies = serializers.ListField(
        child=serializers.CharField(), required=False, allow_empty=True
    )

class AnalyzeRequestSerializer(serializers.Serializer):
    tasks = TaskInputSerializer(many=True)
    strategy = serializers.ChoiceField(
        choices=["fastest_wins", "high_impact", "deadline_driven", "smart_balance"],
        default="smart_balance",
        required=False,
    )
